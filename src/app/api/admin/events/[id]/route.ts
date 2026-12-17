import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { eventSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const body = await req.json();
    const parsed = eventSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query(
      `UPDATE events SET
        slug = COALESCE($2, slug),
        title = COALESCE($3, title),
        edition_label = COALESCE($4, edition_label),
        subtitle = COALESCE($5, subtitle),
        description = COALESCE($6, description),
        status = COALESCE($7, status),
        starts_at = COALESCE($8, starts_at),
        ends_at = COALESCE($9, ends_at),
        venue_name = COALESCE($10, venue_name),
        full_address = COALESCE($11, full_address),
        age_rating = COALESCE($12, age_rating),
        djs = COALESCE($13::jsonb, djs),
        rules = COALESCE($14::jsonb, rules),
        banner_url = COALESCE($15, banner_url),
        featured = COALESCE($16, featured),
        updated_at = NOW()
      WHERE id = $1
      RETURNING id`,
      [
        id,
        d.slug ?? null,
        d.title ?? null,
        d.editionLabel ?? null,
        d.subtitle ?? null,
        d.description ?? null,
        d.status ?? null,
        d.startsAt ?? null,
        d.endsAt ?? null,
        d.venueName ?? null,
        d.fullAddress ?? null,
        d.ageRating ?? null,
        d.djs ? JSON.stringify(d.djs) : null,
        d.rules ? JSON.stringify(d.rules) : null,
        d.bannerUrl ?? null,
        d.featured ?? null,
      ]
    );

    if (!res.rowCount) {
      return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
    }

    await logAdminAction({
      staffUserId: session.userId,
      action: "event_updated",
      entityType: "events",
      entityId: id,
      details: d,
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const ordersCheck = await query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM orders WHERE event_id = $1",
      [id]
    );

    if (Number(ordersCheck.rows[0]?.count ?? 0) > 0) {
      await query("UPDATE events SET status = 'ended', updated_at = NOW() WHERE id = $1", [id]);
      await logAdminAction({
        staffUserId: session.userId,
        action: "event_archived",
        entityType: "events",
        entityId: id,
        details: { reason: "has_orders" },
        ipAddress: getRequestIp(req),
      });
      return NextResponse.json({ ok: true, archived: true });
    }

    const res = await query("DELETE FROM events WHERE id = $1 RETURNING id", [id]);
    if (!res.rowCount) {
      return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
    }

    await logAdminAction({
      staffUserId: session.userId,
      action: "event_deleted",
      entityType: "events",
      entityId: id,
      ipAddress: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, deleted: true });
  });
}
