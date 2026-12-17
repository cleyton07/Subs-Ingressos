import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { eventSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  return withAdminGuard(async () => {
    const res = await query(`
      SELECT
        e.*,
        COALESCE(
          (SELECT json_agg(tc ORDER BY tc.sort_order ASC, tc.created_at ASC)
           FROM ticket_categories tc WHERE tc.event_id = e.id),
          '[]'::json
        ) AS categories
      FROM events e
      ORDER BY e.featured DESC, e.created_at DESC
    `);
    return NextResponse.json({ events: res.rows });
  });
}

export async function POST(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const body = await req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query<{ id: string }>(
      `INSERT INTO events (
        slug, title, edition_label, subtitle, description, status,
        starts_at, ends_at, venue_name, full_address, age_rating,
        djs, rules, banner_url, featured
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15)
      RETURNING id`,
      [
        d.slug,
        d.title,
        d.editionLabel,
        d.subtitle,
        d.description,
        d.status,
        d.startsAt ?? null,
        d.endsAt ?? null,
        d.venueName,
        d.fullAddress,
        d.ageRating,
        JSON.stringify(d.djs),
        JSON.stringify(d.rules),
        d.bannerUrl ?? null,
        d.featured,
      ]
    );

    const eventId = res.rows[0]?.id;
    await logAdminAction({
      staffUserId: session.userId,
      action: "event_created",
      entityType: "events",
      entityId: eventId,
      details: { slug: d.slug, status: d.status },
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ id: eventId }, { status: 201 });
  });
}
