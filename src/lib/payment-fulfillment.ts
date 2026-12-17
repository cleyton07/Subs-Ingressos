import { withTransaction } from "./db";
import { encryptPII, generateSecureToken, hashLookup } from "./security";
import { sendOrderConfirmedEmail } from "./tickets-email";

export interface ConfirmPaymentResult {
  outcome:
    | "confirmed"
    | "already_paid"
    | "duplicate_webhook"
    | "refund_review"
    | "not_found";
  orderNumber?: string;
}

/**
 * Atomically confirms a payment, converts reserved stock to sold, and issues tickets.
 * Idempotent on repeated webhooks and routes late payments (after expiry) to refund_review.
 */
export async function confirmOrderPayment(params: {
  orderId: string;
  provider: "mercadopago" | "manual";
  externalPaymentId?: string | null;
  verifiedAmountCents: number;
  webhookEvent?: {
    externalEventId: string;
    paymentId: string;
    payloadHash: string;
  };
  staffUserId?: string | null;
}): Promise<ConfirmPaymentResult> {
  const result = await withTransaction<ConfirmPaymentResult>(async (client) => {
    if (params.webhookEvent) {
      const whRes = await client.query<{ id: string }>(
        `INSERT INTO webhook_events (provider, external_event_id, payment_id, payload_hash)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (provider, external_event_id) DO NOTHING
         RETURNING id`,
        [
          params.provider,
          params.webhookEvent.externalEventId,
          params.webhookEvent.paymentId,
          params.webhookEvent.payloadHash,
        ]
      );
      if (!whRes.rowCount) {
        return { outcome: "duplicate_webhook" };
      }
    }

    const orderRes = await client.query<{
      id: string;
      order_number: string;
      event_id: string;
      buyer_name: string;
      buyer_cpf_masked: string;
      total_cents: number;
      status: string;
    }>("SELECT * FROM orders WHERE id = $1 FOR UPDATE", [params.orderId]);

    const order = orderRes.rows[0];
    if (!order) {
      return { outcome: "not_found" };
    }

    if (order.status === "paid") {
      return { outcome: "already_paid", orderNumber: order.order_number };
    }

    const amountMatches = params.verifiedAmountCents === order.total_cents;
    if (order.status === "expired" || !amountMatches) {
      await client.query(
        "UPDATE orders SET status = 'refund_review', updated_at = NOW() WHERE id = $1",
        [order.id]
      );
      await client.query(
        `INSERT INTO payments (order_id, provider, external_payment_id, status, amount_cents, verified_at)
         VALUES ($1, $2, $3, 'refund_review', $4, NOW())
         ON CONFLICT (external_payment_id) DO UPDATE SET status = 'refund_review', verified_at = NOW()`,
        [order.id, params.provider, params.externalPaymentId ?? null, params.verifiedAmountCents]
      );
      return { outcome: "refund_review", orderNumber: order.order_number };
    }

    if (order.status !== "pending" && order.status !== "awaiting_review") {
      return { outcome: "refund_review", orderNumber: order.order_number };
    }

    const itemsRes = await client.query<{
      id: string;
      item_type: "ticket" | "transport";
      ticket_category_id: string | null;
      transport_vehicle_id: string | null;
      transport_route_id: string | null;
      quantity: number;
    }>("SELECT * FROM order_items WHERE order_id = $1", [order.id]);

    for (const item of itemsRes.rows) {
      if (item.item_type === "ticket" && item.ticket_category_id) {
        await client.query(
          `UPDATE ticket_categories
           SET reserved_count = GREATEST(0, reserved_count - $2),
               sold_count = sold_count + $2
           WHERE id = $1`,
          [item.ticket_category_id, item.quantity]
        );
      } else if (item.item_type === "transport" && item.transport_vehicle_id) {
        await client.query(
          `UPDATE transport_vehicles
           SET reserved_count = GREATEST(0, reserved_count - $2),
               sold_count = sold_count + $2
           WHERE id = $1`,
          [item.transport_vehicle_id, item.quantity]
        );
      }

      const ticketType = item.item_type === "ticket" ? "entry" : "transport";
      for (let i = 0; i < item.quantity; i++) {
        const rawQrToken = generateSecureToken(24);
        const qrTokenHash = hashLookup(rawQrToken);
        const qrTokenEncrypted = encryptPII(rawQrToken);
        const code = `SR-${generateSecureToken(4).toUpperCase()}`;

        await client.query(
          `INSERT INTO tickets (
            order_id, order_item_id, event_id, ticket_type,
            ticket_category_id, transport_vehicle_id, transport_route_id,
            holder_name, holder_cpf_masked, code, qr_token_hash, qr_token_encrypted, status
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'valid')`,
          [
            order.id,
            item.id,
            order.event_id,
            ticketType,
            item.ticket_category_id,
            item.transport_vehicle_id,
            item.transport_route_id,
            order.buyer_name,
            order.buyer_cpf_masked,
            code,
            qrTokenHash,
            qrTokenEncrypted,
          ]
        );
      }
    }

    await client.query(
      "UPDATE orders SET status = 'paid', updated_at = NOW() WHERE id = $1",
      [order.id]
    );

    if (params.externalPaymentId) {
      await client.query(
        `UPDATE payments SET status = 'approved', verified_at = NOW()
         WHERE external_payment_id = $1`,
        [params.externalPaymentId]
      );
    } else {
      await client.query(
        `INSERT INTO payments (order_id, provider, status, amount_cents, verified_at)
         VALUES ($1, $2, 'approved', $3, NOW())`,
        [order.id, params.provider, order.total_cents]
      );
    }

    if (params.provider === "manual" && params.staffUserId) {
      await client.query(
        `UPDATE payment_receipts
         SET status = 'approved', reviewed_by = $2, reviewed_at = NOW()
         WHERE order_id = $1 AND status = 'pending'`,
        [order.id, params.staffUserId]
      );
    }

    return { outcome: "confirmed" as const, orderNumber: order.order_number };
  });

  if (result.outcome === "confirmed") {
    void sendOrderConfirmedEmail(params.orderId);
  }

  return result;
}

/**
 * Rejects a pending/awaiting_review order manually in admin and releases reserved stock.
 */
export async function rejectOrderPayment(params: {
  orderId: string;
  staffUserId: string;
  reason: string;
}): Promise<{ ok: boolean; error?: string }> {
  return withTransaction(async (client) => {
    const orderRes = await client.query<{ id: string; status: string }>(
      "SELECT id, status FROM orders WHERE id = $1 FOR UPDATE",
      [params.orderId]
    );
    const order = orderRes.rows[0];
    if (!order) return { ok: false, error: "Pedido não encontrado." };

    if (order.status !== "pending" && order.status !== "awaiting_review") {
      return { ok: false, error: `Pedido com status '${order.status}' não pode ser rejeitado.` };
    }

    const itemsRes = await client.query<{
      item_type: "ticket" | "transport";
      ticket_category_id: string | null;
      transport_vehicle_id: string | null;
      quantity: number;
    }>("SELECT item_type, ticket_category_id, transport_vehicle_id, quantity FROM order_items WHERE order_id = $1", [
      order.id,
    ]);

    for (const item of itemsRes.rows) {
      if (item.item_type === "ticket" && item.ticket_category_id) {
        await client.query(
          "UPDATE ticket_categories SET reserved_count = GREATEST(0, reserved_count - $2) WHERE id = $1",
          [item.ticket_category_id, item.quantity]
        );
      } else if (item.item_type === "transport" && item.transport_vehicle_id) {
        await client.query(
          "UPDATE transport_vehicles SET reserved_count = GREATEST(0, reserved_count - $2) WHERE id = $1",
          [item.transport_vehicle_id, item.quantity]
        );
      }
    }

    await client.query("UPDATE orders SET status = 'rejected', updated_at = NOW() WHERE id = $1", [
      order.id,
    ]);

    await client.query(
      `UPDATE payment_receipts
       SET status = 'rejected', reviewed_by = $2, review_reason = $3, reviewed_at = NOW()
       WHERE order_id = $1 AND status = 'pending'`,
      [order.id, params.staffUserId, params.reason]
    );

    return { ok: true };
  });
}
