import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/lib/db";
import {
  fetchMercadoPagoPayment,
  isMercadoPagoConfigured,
  verifyMercadoPagoWebhookSignature,
} from "@/lib/mercadopago";
import { confirmOrderPayment } from "@/lib/payment-fulfillment";

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured() || !isMercadoPagoConfigured()) {
    return NextResponse.json({ error: "Integração não configurada." }, { status: 503 });
  }

  const rawBody = await req.text();
  let payload: { id?: string | number; type?: string; action?: string; data?: { id?: string | number } };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const dataId = String(
    req.nextUrl.searchParams.get("data.id") ?? payload.data?.id ?? ""
  );
  if (!dataId) {
    return NextResponse.json({ ok: true, ignored: "no_data_id" });
  }

  const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() || "";
  if (webhookSecret) {
    const valid = verifyMercadoPagoWebhookSignature({
      xSignature: req.headers.get("x-signature"),
      xRequestId: req.headers.get("x-request-id"),
      dataId,
      secret: webhookSecret,
    });
    if (!valid) {
      return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "MERCADOPAGO_WEBHOOK_SECRET obrigatório em produção." },
      { status: 500 }
    );
  }

  if (payload.type && payload.type !== "payment") {
    return NextResponse.json({ ok: true, ignored: payload.type });
  }

  const mpPayment = await fetchMercadoPagoPayment(dataId);
  if (mpPayment.status !== "approved") {
    return NextResponse.json({ ok: true, status: mpPayment.status });
  }

  if (!mpPayment.externalReference) {
    return NextResponse.json({ ok: true, ignored: "no_external_reference" });
  }

  const orderRes = await query<{ id: string }>(
    "SELECT id FROM orders WHERE order_number = $1 LIMIT 1",
    [mpPayment.externalReference]
  );
  const orderId = orderRes.rows[0]?.id;
  if (!orderId) {
    return NextResponse.json({ ok: true, ignored: "order_not_found" });
  }

  const externalEventId = String(payload.id ?? `mp-pay-${mpPayment.id}-${mpPayment.status}`);
  const payloadHash = crypto.createHash("sha256").update(rawBody).digest("hex");

  const result = await confirmOrderPayment({
    orderId,
    provider: "mercadopago",
    externalPaymentId: mpPayment.id,
    verifiedAmountCents: mpPayment.transactionAmountCents,
    webhookEvent: {
      externalEventId,
      paymentId: mpPayment.id,
      payloadHash,
    },
  });

  return NextResponse.json({ ok: true, outcome: result.outcome });
}
