import crypto from "node:crypto";

export interface MercadoPagoPixResult {
  externalPaymentId: string;
  status: string;
  qrCode: string;
  qrCodeBase64: string;
}

export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim());
}

/**
 * Validates Mercado Pago x-signature header (ts=...,v1=...) against manifest.
 */
export function verifyMercadoPagoWebhookSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string;
  secret: string;
}): boolean {
  if (!params.xSignature || !params.secret) return false;

  const parts = Object.fromEntries(
    params.xSignature.split(",").map((kv) => {
      const [k, ...rest] = kv.trim().split("=");
      return [k, rest.join("=")];
    })
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId ?? ""};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", params.secret)
    .update(manifest)
    .digest("hex");

  const a = Buffer.from(v1, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createMercadoPagoPixPayment(params: {
  orderNumber: string;
  amountCents: number;
  description: string;
  buyerEmail: string;
  buyerName: string;
  buyerCpf: string;
  expiresAtIso: string;
  notificationUrl: string;
}): Promise<MercadoPagoPixResult> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado.");
  }

  const response = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `subverso-${params.orderNumber}`,
    },
    body: JSON.stringify({
      transaction_amount: Number((params.amountCents / 100).toFixed(2)),
      description: params.description,
      payment_method_id: "pix",
      external_reference: params.orderNumber,
      date_of_expiration: params.expiresAtIso,
      notification_url: params.notificationUrl,
      payer: {
        email: params.buyerEmail,
        first_name: params.buyerName.split(" ")[0] || params.buyerName,
        identification: {
          type: "CPF",
          number: params.buyerCpf,
        },
      },
    }),
  });

  const data = (await response.json()) as {
    id?: number | string;
    status?: string;
    message?: string;
    point_of_interaction?: {
      transaction_data?: {
        qr_code?: string;
        qr_code_base64?: string;
      };
    };
  };

  if (!response.ok || !data.id) {
    throw new Error(data.message ?? "Erro ao gerar cobrança PIX no Mercado Pago.");
  }

  const txData = data.point_of_interaction?.transaction_data;
  if (!txData?.qr_code || !txData?.qr_code_base64) {
    throw new Error("Mercado Pago não retornou dados do QR Code PIX.");
  }

  return {
    externalPaymentId: String(data.id),
    status: data.status ?? "pending",
    qrCode: txData.qr_code,
    qrCodeBase64: txData.qr_code_base64,
  };
}

export async function fetchMercadoPagoPayment(paymentId: string): Promise<{
  id: string;
  status: string;
  transactionAmountCents: number;
  externalReference: string | null;
}> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado.");
  }

  const response = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Falha ao consultar pagamento ${paymentId} no Mercado Pago.`);
  }

  const data = (await response.json()) as {
    id: number | string;
    status: string;
    transaction_amount: number;
    external_reference?: string | null;
  };

  return {
    id: String(data.id),
    status: data.status,
    transactionAmountCents: Math.round(Number(data.transaction_amount) * 100),
    externalReference: data.external_reference ?? null,
  };
}
