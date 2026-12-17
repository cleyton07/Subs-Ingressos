import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query, withTransaction } from "@/lib/db";
import { getSupabaseAdmin, isSupabaseStorageConfigured } from "@/lib/supabase-admin";
import {
  MAX_RECEIPT_SIZE_BYTES,
  detectReceiptMimeByMagicBytes,
} from "@/lib/receipt-validation";
import { checkRateLimit, hashLookup } from "@/lib/security";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = checkRateLimit(`receipt:${ip}`, 8, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Muitos envios. Aguarde ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured() || !isSupabaseStorageConfigured()) {
    return NextResponse.json(
      { error: "Storage privado ou banco de dados não configurado neste ambiente." },
      { status: 503 }
    );
  }

  const { orderNumber } = await params;
  const formData = await req.formData();
  const token = String(formData.get("token") ?? "");
  const file = formData.get("file");

  if (!token || !(file instanceof File)) {
    return NextResponse.json({ error: "Token e arquivo são obrigatórios." }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_RECEIPT_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Arquivo inválido ou maior que o limite de 5 MB." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectReceiptMimeByMagicBytes(buffer);
  if (!detectedMime) {
    return NextResponse.json(
      { error: "Conteúdo inválido. Envie apenas JPG, PNG ou PDF válido." },
      { status: 400 }
    );
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const tokenHash = hashLookup(token);

  const orderRes = await query<{
    id: string;
    status: string;
    expires_at: Date;
  }>(
    "SELECT id, status, expires_at FROM orders WHERE order_number = $1 AND access_token_hash = $2 LIMIT 1",
    [orderNumber, tokenHash]
  );

  const order = orderRes.rows[0];
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }
  if (order.status !== "pending" && order.status !== "awaiting_review") {
    return NextResponse.json(
      { error: `Pedido com status '${order.status}' não aceita comprovante.` },
      { status: 409 }
    );
  }

  // Evita abuso reutilizando o mesmo arquivo em outro pedido
  const duplicateFile = await query<{ order_id: string }>(
    "SELECT order_id FROM payment_receipts WHERE sha256 = $1 AND order_id <> $2 LIMIT 1",
    [sha256, order.id]
  );
  if (duplicateFile.rows[0]) {
    return NextResponse.json(
      { error: "Este comprovante já foi utilizado em outro pedido." },
      { status: 409 }
    );
  }

  const ext = detectedMime === "application/pdf" ? "pdf" : detectedMime === "image/png" ? "png" : "jpg";
  const storagePath = `${order.id}/${Date.now()}-${sha256.slice(0, 12)}.${ext}`;

  const supabase = getSupabaseAdmin();
  const uploadRes = await supabase.storage.from("receipts").upload(storagePath, buffer, {
    contentType: detectedMime,
    upsert: false,
  });

  if (uploadRes.error) {
    console.error("[receipt-upload]", uploadRes.error);
    return NextResponse.json({ error: "Falha ao salvar comprovante no storage." }, { status: 500 });
  }

  await withTransaction(async (client) => {
    const existingCount = await client.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM payment_receipts WHERE order_id = $1",
      [order.id]
    );
    const isFirstReceipt = Number(existingCount.rows[0]?.count ?? 0) === 0;

    const settingsRes = await client.query<{ receipt_hold_minutes: number }>(
      "SELECT receipt_hold_minutes FROM site_settings WHERE id = 1"
    );
    const holdMinutes = settingsRes.rows[0]?.receipt_hold_minutes ?? 15;

    await client.query(
      `INSERT INTO payment_receipts (order_id, storage_path, mime_type, size_bytes, sha256, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')`,
      [order.id, storagePath, detectedMime, file.size, sha256]
    );

    if (isFirstReceipt) {
      await client.query(
        `UPDATE orders
         SET status = 'awaiting_review',
             expires_at = GREATEST(expires_at, NOW() + ($2 || ' minutes')::interval),
             updated_at = NOW()
         WHERE id = $1`,
        [order.id, String(holdMinutes)]
      );
    } else {
      await client.query(
        `UPDATE orders SET status = 'awaiting_review', updated_at = NOW() WHERE id = $1`,
        [order.id]
      );
    }
  });

  return NextResponse.json({
    ok: true,
    message: "Comprovante enviado para análise da equipe. Ele não aprova o ingresso automaticamente.",
  });
}
