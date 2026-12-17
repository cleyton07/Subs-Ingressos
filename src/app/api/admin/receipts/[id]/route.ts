import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard } from "@/lib/admin-api";
import { query } from "@/lib/db";
import { getSupabaseAdmin, isSupabaseStorageConfigured } from "@/lib/supabase-admin";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async () => {
    if (!isSupabaseStorageConfigured()) {
      return NextResponse.json({ error: "Storage não configurado." }, { status: 503 });
    }
    const { id } = await params;
    const res = await query<{ storage_path: string }>(
      "SELECT storage_path FROM payment_receipts WHERE id = $1 LIMIT 1",
      [id]
    );
    const receipt = res.rows[0];
    if (!receipt) {
      return NextResponse.json({ error: "Comprovante não encontrado." }, { status: 404 });
    }

    const supabase = getSupabaseAdmin();
    const signed = await supabase.storage
      .from("receipts")
      .createSignedUrl(receipt.storage_path, 120);

    if (signed.error || !signed.data?.signedUrl) {
      return NextResponse.json({ error: "Falha ao gerar URL segura." }, { status: 500 });
    }

    return NextResponse.json({ signedUrl: signed.data.signedUrl });
  });
}
