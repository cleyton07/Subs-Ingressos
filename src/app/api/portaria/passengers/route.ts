import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { isDatabaseConfigured, query } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    await requireStaffSession(["admin", "portaria"]);
  } catch (err) {
    const status = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: "Acesso restrito à equipe." }, { status });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503 });
  }

  const city = req.nextUrl.searchParams.get("city")?.trim() || null;

  const res = await query(
    `SELECT
      t.id, t.code, t.holder_name, t.holder_cpf_masked, t.status, t.used_at,
      e.title AS event_title,
      tv.type AS vehicle_type, tv.name AS vehicle_name,
      tr.city, tr.boarding_point, tr.departure_time
     FROM tickets t
     JOIN events e ON e.id = t.event_id
     JOIN transport_vehicles tv ON tv.id = t.transport_vehicle_id
     LEFT JOIN transport_routes tr ON tr.id = t.transport_route_id
     WHERE t.ticket_type = 'transport'
       ${city ? "AND tr.city ILIKE $1" : ""}
     ORDER BY tr.city ASC, tv.name ASC, t.holder_name ASC`,
    city ? [`%${city}%`] : []
  );

  return NextResponse.json({ passengers: res.rows });
}
