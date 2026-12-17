import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { routeSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const body = await req.json();
    const parsed = routeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query<{ id: string }>(
      `INSERT INTO transport_routes (
        vehicle_id, city, boarding_point, address_notes, departure_time, active, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING id`,
      [d.vehicleId, d.city, d.boardingPoint, d.addressNotes, d.departureTime, d.active, d.sortOrder]
    );

    const id = res.rows[0]?.id;
    await logAdminAction({
      staffUserId: session.userId,
      action: "route_created",
      entityType: "transport_routes",
      entityId: id,
      details: { city: d.city, boardingPoint: d.boardingPoint },
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ id }, { status: 201 });
  });
}
