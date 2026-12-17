import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { siteSettingsSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  return withAdminGuard(async () => {
    const res = await query("SELECT * FROM site_settings WHERE id = 1 LIMIT 1");
    return NextResponse.json({ settings: res.rows[0] ?? null });
  });
}

export async function PATCH(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const body = await req.json();
    const parsed = siteSettingsSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await query(
      `INSERT INTO site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`
    );
    await query(
      `UPDATE site_settings SET
        brand_name = COALESCE($1, brand_name),
        logo_url = COALESCE($2, logo_url),
        instagram_url = COALESCE($3, instagram_url),
        contact_email = COALESCE($4, contact_email),
        contact_whatsapp = COALESCE($5, contact_whatsapp),
        pix_expiration_minutes = COALESCE($6, pix_expiration_minutes),
        receipt_hold_minutes = COALESCE($7, receipt_hold_minutes),
        service_fee_bps = COALESCE($8, service_fee_bps),
        privacy_policy_text = COALESCE($9, privacy_policy_text),
        updated_at = NOW()
      WHERE id = 1`,
      [
        d.brandName ?? null,
        d.logoUrl ?? null,
        d.instagramUrl ?? null,
        d.contactEmail ?? null,
        d.contactWhatsApp ?? null,
        d.pixExpirationMinutes ?? null,
        d.receiptHoldMinutes ?? null,
        d.serviceFeeBps ?? null,
        d.privacyPolicyText ?? null,
      ]
    );

    await logAdminAction({
      staffUserId: session.userId,
      action: "settings_updated",
      entityType: "site_settings",
      entityId: "1",
      details: d,
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ ok: true });
  });
}
