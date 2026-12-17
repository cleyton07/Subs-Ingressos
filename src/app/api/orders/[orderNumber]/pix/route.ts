import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/lib/db";
import {
  createMercadoPagoPixPayment,
  isMercadoPagoConfigured,
} from "@/lib/mercadopago";
import { decryptPII, hashLookup } from "@/lib/security";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503 });
  }
  if (!isMercadoPagoConfigured()) {
    return NextResponse.json(
      {
        error:
          "Credenciais do Mercado Pago (MERCADOPAGO_ACCESS_TOKEN) não configuradas. Use o envio de comprovante ou configure o token no .env.",
      },
      { status: 503 }
    );
  }

  const { orderNumber } = await params;
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token) {
    return NextResponse.json({ error: "Token do pedido obrigatório." }, { status: 401 });
  }

  const tokenHash = hashLookup(body.token);
  const orderRes = await query<{
    id: string;
    order_number: string;
    buyer_name: string;
    buyer_email: string;
    buyer_cpf_encrypted: string;
    total_cents: number;
    status: string;
    expires_at: Date;
    event_title: string;
    is_demo: boolean;
  }>(
    `SELECT o.*, e.title AS event_title, e.is_demo
     FROM orders o
     JOIN events e ON e.id = o.event_id
     WHERE o.order_number = $1 AND o.access_token_hash = $2
     LIMIT 1`,
    [orderNumber, tokenHash]
  );

  const order = orderRes.rows[0];
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }
  if (order.is_demo) {
    return NextResponse.json(
      { error: "Evento exemplo: geração de cobrança PIX real desabilitada." },
      { status: 403 }
    );
  }
  if (order.status !== "pending" && order.status !== "awaiting_review") {
    return NextResponse.json(
      { error: `Pedido com status '${order.status}' não aceita novo PIX.` },
      { status: 409 }
    );
  }

  // Reaproveita PIX já gerado para este pedido se ainda válido
  const existingPix = await query<{
    external_payment_id: string;
    qr_code: string;
    qr_code_base64: string;
    expires_at: Date;
  }>(
    `SELECT external_payment_id, qr_code, qr_code_base64, expires_at
     FROM payments
     WHERE order_id = $1 AND provider = 'mercadopago' AND qr_code IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [order.id]
  );

  if (existingPix.rows[0]) {
    return NextResponse.json({
      externalPaymentId: existingPix.rows[0].external_payment_id,
      qrCode: existingPix.rows[0].qr_code,
      qrCodeBase64: existingPix.rows[0].qr_code_base64,
      expiresAt: existingPix.rows[0].expires_at,
    });
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const pix = await createMercadoPagoPixPayment({
    orderNumber: order.order_number,
    amountCents: order.total_cents,
    description: `SUBVERSO ROOF - ${order.event_title} (${order.order_number})`,
    buyerEmail: order.buyer_email,
    buyerName: order.buyer_name,
    buyerCpf: decryptPII(order.buyer_cpf_encrypted),
    expiresAtIso: new Date(order.expires_at).toISOString(),
    notificationUrl: `${appUrl}/api/webhooks/mercadopago`,
  });

  await query(
    `INSERT INTO payments (
      order_id, provider, external_payment_id, status, amount_cents, qr_code, qr_code_base64, expires_at
    ) VALUES ($1, 'mercadopago', $2, $3, $4, $5, $6, $7)
    ON CONFLICT (external_payment_id) DO NOTHING`,
    [
      order.id,
      pix.externalPaymentId,
      pix.status,
      order.total_cents,
      pix.qrCode,
      pix.qrCodeBase64,
      order.expires_at,
    ]
  );

  return NextResponse.json({
    externalPaymentId: pix.externalPaymentId,
    qrCode: pix.qrCode,
    qrCodeBase64: pix.qrCodeBase64,
    expiresAt: order.expires_at,
  });
}
