import type { PoolClient } from "pg";
import { withTransaction, query } from "./db";
import {
  calculateOrderTotals,
  formatOrderNumber,
  sanitizeBuyerData,
  type CheckoutInput,
} from "./checkout-domain";
import {
  encryptPII,
  generateSecureToken,
  hashLookup,
  maskCPF,
  maskPhone,
} from "./security";

export class CheckoutError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Releases expired pending/awaiting_review orders atomically and returns stock.
 */
export async function releaseExpiredOrders(existingClient?: PoolClient): Promise<number> {
  const run = async (client: PoolClient) => {
    const expiredRes = await client.query<{ id: string }>(
      `SELECT id FROM orders
       WHERE status IN ('pending', 'awaiting_review') AND expires_at <= NOW()
       FOR UPDATE SKIP LOCKED`
    );

    if (expiredRes.rows.length === 0) return 0;

    const orderIds = expiredRes.rows.map((r) => r.id);

    const itemsRes = await client.query<{
      item_type: "ticket" | "transport";
      ticket_category_id: string | null;
      transport_vehicle_id: string | null;
      quantity: number;
    }>(
      `SELECT item_type, ticket_category_id, transport_vehicle_id, quantity
       FROM order_items
       WHERE order_id = ANY($1::uuid[])`,
      [orderIds]
    );

    for (const item of itemsRes.rows) {
      if (item.item_type === "ticket" && item.ticket_category_id) {
        await client.query(
          `UPDATE ticket_categories
           SET reserved_count = GREATEST(0, reserved_count - $2)
           WHERE id = $1`,
          [item.ticket_category_id, item.quantity]
        );
      } else if (item.item_type === "transport" && item.transport_vehicle_id) {
        await client.query(
          `UPDATE transport_vehicles
           SET reserved_count = GREATEST(0, reserved_count - $2)
           WHERE id = $1`,
          [item.transport_vehicle_id, item.quantity]
        );
      }
    }

    await client.query(
      `UPDATE orders
       SET status = 'expired', updated_at = NOW()
       WHERE id = ANY($1::uuid[])`,
      [orderIds]
    );

    return orderIds.length;
  };

  if (existingClient) return run(existingClient);
  return withTransaction(run);
}

/**
 * Creates a reservation in a single database transaction with row locks (SELECT ... FOR UPDATE)
 * and per-CPF advisory lock to prevent concurrent bypass of max_per_cpf.
 */
export async function createOrderReservation(input: CheckoutInput): Promise<{
  orderId: string;
  orderNumber: string;
  accessToken: string;
  subtotalCents: number;
  feeCents: number;
  totalCents: number;
  expiresAt: string;
}> {
  if (input.tickets.length === 0 && !input.transport) {
    throw new CheckoutError("Selecione ao menos 1 ingresso ou transporte.", 400);
  }

  const { cpfDigits, phoneDigits, emailNormalized } = sanitizeBuyerData(input);
  const cpfHash = hashLookup(cpfDigits);
  const accessToken = generateSecureToken(24);
  const accessTokenHash = hashLookup(accessToken);

  return withTransaction(async (client) => {
    // 1. Devolve vagas de reservas expiradas antes de checar estoque
    await releaseExpiredOrders(client);

    // 2. Serializa pedidos concorrentes do mesmo CPF neste evento
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `${cpfHash}:${input.eventId}`,
    ]);

    // 3. Verifica evento publicado, bloqueio de evento exemplo e configurações
    const evtRes = await client.query<{ id: string; status: string; is_demo: boolean }>(
      "SELECT id, status, is_demo FROM events WHERE id = $1 LIMIT 1",
      [input.eventId]
    );
    const evt = evtRes.rows[0];
    if (!evt || evt.status !== "published") {
      throw new CheckoutError("Evento não está disponível para vendas.", 404);
    }
    if (evt.is_demo) {
      throw new CheckoutError(
        "Evento exemplo: cobrança real desabilitada nesta demonstração.",
        403
      );
    }

    const settingsRes = await client.query<{
      pix_expiration_minutes: number;
      service_fee_bps: number;
    }>("SELECT pix_expiration_minutes, service_fee_bps FROM site_settings WHERE id = 1");
    const pixMinutes = settingsRes.rows[0]?.pix_expiration_minutes ?? 15;
    const feeBps = settingsRes.rows[0]?.service_fee_bps ?? 0;

    // Agrupa quantidades por categoria caso venham repetidas
    const ticketQtyMap = new Map<string, number>();
    for (const t of input.tickets) {
      ticketQtyMap.set(t.categoryId, (ticketQtyMap.get(t.categoryId) ?? 0) + t.quantity);
    }
    const sortedCategoryIds = Array.from(ticketQtyMap.keys()).sort();

    const lineItemsToInsert: Array<{
      itemType: "ticket" | "transport";
      ticketCategoryId: string | null;
      transportVehicleId: string | null;
      transportRouteId: string | null;
      quantity: number;
      unitPriceCents: number;
      totalCents: number;
    }> = [];

    let totalTicketCount = 0;

    // 4. Trava de linha (FOR UPDATE) nas categorias de ingresso em ordem determinística
    for (const categoryId of sortedCategoryIds) {
      const qty = ticketQtyMap.get(categoryId) ?? 0;
      const catRes = await client.query<{
        id: string;
        event_id: string;
        name: string;
        price_cents: number;
        capacity: number;
        reserved_count: number;
        sold_count: number;
        max_per_cpf: number;
        max_per_order: number;
        sales_start_at: Date | null;
        sales_end_at: Date | null;
        active: boolean;
      }>("SELECT * FROM ticket_categories WHERE id = $1 FOR UPDATE", [categoryId]);

      const cat = catRes.rows[0];
      if (!cat || cat.event_id !== input.eventId || !cat.active) {
        throw new CheckoutError("Categoria de ingresso indisponível.", 400);
      }

      const now = new Date();
      if (cat.sales_start_at && now < new Date(cat.sales_start_at)) {
        throw new CheckoutError(`Vendas para ${cat.name} ainda não iniciaram.`, 400);
      }
      if (cat.sales_end_at && now > new Date(cat.sales_end_at)) {
        throw new CheckoutError(`Vendas para ${cat.name} encerradas.`, 400);
      }
      if (qty > cat.max_per_order) {
        throw new CheckoutError(
          `Máximo de ${cat.max_per_order} ingresso(s) por pedido em ${cat.name}.`,
          400
        );
      }

      const existingCpfQtyRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(oi.quantity), 0)::text AS total
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.buyer_cpf_hash = $1
           AND o.event_id = $2
           AND oi.ticket_category_id = $3
           AND o.status IN ('pending', 'awaiting_review', 'paid')`,
        [cpfHash, input.eventId, categoryId]
      );
      const alreadyBoughtOrReserved = Number(existingCpfQtyRes.rows[0]?.total ?? 0);
      if (alreadyBoughtOrReserved + qty > cat.max_per_cpf) {
        throw new CheckoutError(
          `Limite de ${cat.max_per_cpf} ingresso(s) por CPF excedido em ${cat.name}.`,
          409
        );
      }

      const available = cat.capacity - cat.reserved_count - cat.sold_count;
      if (qty > available) {
        throw new CheckoutError(
          `Estoque insuficiente para ${cat.name} (restam ${Math.max(0, available)}).`,
          409
        );
      }

      await client.query(
        "UPDATE ticket_categories SET reserved_count = reserved_count + $2 WHERE id = $1",
        [categoryId, qty]
      );

      totalTicketCount += qty;
      lineItemsToInsert.push({
        itemType: "ticket",
        ticketCategoryId: categoryId,
        transportVehicleId: null,
        transportRouteId: null,
        quantity: qty,
        unitPriceCents: cat.price_cents,
        totalCents: cat.price_cents * qty,
      });
    }

    // 5. Trava de linha (FOR UPDATE) no transporte se selecionado
    if (input.transport) {
      const tr = input.transport;
      const vehRes = await client.query<{
        id: string;
        event_id: string;
        name: string;
        price_cents: number;
        capacity: number;
        reserved_count: number;
        sold_count: number;
        allow_without_ticket: boolean;
        active: boolean;
      }>("SELECT * FROM transport_vehicles WHERE id = $1 FOR UPDATE", [tr.vehicleId]);

      const veh = vehRes.rows[0];
      if (!veh || veh.event_id !== input.eventId || !veh.active) {
        throw new CheckoutError("Veículo de transporte indisponível.", 400);
      }
      if (!veh.allow_without_ticket && totalTicketCount === 0) {
        throw new CheckoutError(
          `${veh.name} exige a compra de pelo menos 1 ingresso no mesmo pedido.`,
          400
        );
      }

      const routeRes = await client.query<{ id: string; vehicle_id: string; active: boolean }>(
        "SELECT id, vehicle_id, active FROM transport_routes WHERE id = $1 LIMIT 1",
        [tr.routeId]
      );
      const route = routeRes.rows[0];
      if (!route || route.vehicle_id !== veh.id || !route.active) {
        throw new CheckoutError("Ponto de embarque inválido para este veículo.", 400);
      }

      const availableSeats = veh.capacity - veh.reserved_count - veh.sold_count;
      if (tr.quantity > availableSeats) {
        throw new CheckoutError(
          `Vagas insuficientes em ${veh.name} (restam ${Math.max(0, availableSeats)}).`,
          409
        );
      }

      await client.query(
        "UPDATE transport_vehicles SET reserved_count = reserved_count + $2 WHERE id = $1",
        [veh.id, tr.quantity]
      );

      lineItemsToInsert.push({
        itemType: "transport",
        ticketCategoryId: null,
        transportVehicleId: veh.id,
        transportRouteId: route.id,
        quantity: tr.quantity,
        unitPriceCents: veh.price_cents,
        totalCents: veh.price_cents * tr.quantity,
      });
    }

    // 6. Cálculo integral no servidor
    const totals = calculateOrderTotals(lineItemsToInsert, feeBps);
    const orderNumber = formatOrderNumber(generateSecureToken(3));
    const expiresAt = new Date(Date.now() + pixMinutes * 60_000);

    const orderRes = await client.query<{ id: string }>(
      `INSERT INTO orders (
        order_number, event_id, buyer_name,
        buyer_cpf_hash, buyer_cpf_encrypted, buyer_cpf_masked,
        buyer_phone_encrypted, buyer_phone_masked,
        buyer_email, buyer_city,
        subtotal_cents, fee_cents, total_cents,
        status, expires_at, access_token_hash
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending',$14,$15)
      RETURNING id`,
      [
        orderNumber,
        input.eventId,
        input.buyerName,
        cpfHash,
        encryptPII(cpfDigits),
        maskCPF(cpfDigits),
        encryptPII(phoneDigits),
        maskPhone(phoneDigits),
        emailNormalized,
        input.buyerCity,
        totals.subtotalCents,
        totals.feeCents,
        totals.totalCents,
        expiresAt.toISOString(),
        accessTokenHash,
      ]
    );

    const orderId = orderRes.rows[0].id;

    for (const item of lineItemsToInsert) {
      await client.query(
        `INSERT INTO order_items (
          order_id, item_type, ticket_category_id, transport_vehicle_id,
          transport_route_id, quantity, unit_price_cents, total_cents
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          orderId,
          item.itemType,
          item.ticketCategoryId,
          item.transportVehicleId,
          item.transportRouteId,
          item.quantity,
          item.unitPriceCents,
          item.totalCents,
        ]
      );
    }

    return {
      orderId,
      orderNumber,
      accessToken,
      subtotalCents: totals.subtotalCents,
      feeCents: totals.feeCents,
      totalCents: totals.totalCents,
      expiresAt: expiresAt.toISOString(),
    };
  });
}

export async function getOrderByNumberAndToken(orderNumber: string, token: string) {
  if (!token) return null;
  const tokenHash = hashLookup(token);

  const res = await query(
    `SELECT
      o.id, o.order_number, o.event_id, o.buyer_name, o.buyer_cpf_masked,
      o.buyer_phone_masked, o.buyer_email, o.buyer_city,
      o.subtotal_cents, o.fee_cents, o.total_cents, o.status,
      o.expires_at, o.created_at,
      e.title AS event_title, e.slug AS event_slug, e.venue_name, e.full_address,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'id', oi.id,
          'item_type', oi.item_type,
          'quantity', oi.quantity,
          'unit_price_cents', oi.unit_price_cents,
          'total_cents', oi.total_cents,
          'category_name', tc.name,
          'vehicle_name', tv.name,
          'route_city', tr.city,
          'boarding_point', tr.boarding_point,
          'departure_time', tr.departure_time
        ))
        FROM order_items oi
        LEFT JOIN ticket_categories tc ON tc.id = oi.ticket_category_id
        LEFT JOIN transport_vehicles tv ON tv.id = oi.transport_vehicle_id
        LEFT JOIN transport_routes tr ON tr.id = oi.transport_route_id
        WHERE oi.order_id = o.id),
        '[]'::json
      ) AS items
    FROM orders o
    JOIN events e ON e.id = o.event_id
    WHERE o.order_number = $1 AND o.access_token_hash = $2
    LIMIT 1`,
    [orderNumber, tokenHash]
  );

  return res.rows[0] ?? null;
}
