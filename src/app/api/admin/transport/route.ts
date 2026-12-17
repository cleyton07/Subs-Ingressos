import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { vehicleSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  return withAdminGuard(async () => {
    const res = await query(`
      SELECT
        tv.*,
        e.title AS event_title,
        COALESCE(
          (SELECT json_agg(tr ORDER BY tr.sort_order ASC, tr.city ASC)
           FROM transport_routes tr WHERE tr.vehicle_id = tv.id),
          '[]'::json
        ) AS routes
      FROM transport_vehicles tv
      JOIN events e ON e.id = tv.event_id
      ORDER BY tv.created_at DESC
    `);
    return NextResponse.json({ vehicles: res.rows });
  });
}

export async function POST(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const body = await req.json();
    const parsed = vehicleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query<{ id: string }>(
      `INSERT INTO transport_vehicles (
        event_id, type, name, description, price_cents, capacity,
        departure_at, return_at, allow_without_ticket, active
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING id`,
      [
        d.eventId,
        d.type,
        d.name,
        d.description,
        d.priceCents,
        d.capacity,
        d.departureAt ?? null,
        d.returnAt ?? null,
        d.allowWithoutTicket,
        d.active,
      ]
    );

    const id = res.rows[0]?.id;
    await logAdminAction({
      staffUserId: session.userId,
      action: "transport_created",
      entityType: "transport_vehicles",
      entityId: id,
      details: { eventId: d.eventId, type: d.type, name: d.name },
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ id }, { status: 201 });
  });
}
