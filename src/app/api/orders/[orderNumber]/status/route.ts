import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/lib/db";
import { hashLookup } from "@/lib/security";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503 });
  }

  const { orderNumber } = await params;
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Token obrigatório." }, { status: 401 });
  }

  const tokenHash = hashLookup(token);
  const res = await query<{
    status: string;
    expires_at: Date;
    qr_code: string | null;
    qr_code_base64: string | null;
    receipt_status: string | null;
    receipt_reason: string | null;
  }>(
    `SELECT
      o.status, o.expires_at,
      (SELECT p.qr_code FROM payments p WHERE p.order_id = o.id AND p.provider = 'mercadopago' ORDER BY p.created_at DESC LIMIT 1) AS qr_code,
      (SELECT p.qr_code_base64 FROM payments p WHERE p.order_id = o.id AND p.provider = 'mercadopago' ORDER BY p.created_at DESC LIMIT 1) AS qr_code_base64,
      (SELECT pr.status FROM payment_receipts pr WHERE pr.order_id = o.id ORDER BY pr.created_at DESC LIMIT 1) AS receipt_status,
      (SELECT pr.review_reason FROM payment_receipts pr WHERE pr.order_id = o.id ORDER BY pr.created_at DESC LIMIT 1) AS receipt_reason
     FROM orders o
     WHERE o.order_number = $1 AND o.access_token_hash = $2
     LIMIT 1`,
    [orderNumber, tokenHash]
  );

  const row = res.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  return NextResponse.json({
    status: row.status,
    expiresAt: row.expires_at,
    pix: row.qr_code
      ? { qrCode: row.qr_code, qrCodeBase64: row.qr_code_base64 }
      : null,
    receipt: row.receipt_status
      ? { status: row.receipt_status, reason: row.receipt_reason }
      : null,
  });
}
