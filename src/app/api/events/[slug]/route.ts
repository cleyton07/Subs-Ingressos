import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  const evtRes = await query(
    "SELECT * FROM events WHERE slug = $1 AND status = 'published' LIMIT 1",
    [slug]
  );
  const event = evtRes.rows[0];
  if (!event) {
    return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
  }

  const [catRes, vehRes, settingsRes] = await Promise.all([
    query(
      `SELECT id, name, description, price_cents, capacity, reserved_count, sold_count,
              max_per_cpf, max_per_order, sales_start_at, sales_end_at, active
       FROM ticket_categories
       WHERE event_id = $1 AND active = true
       ORDER BY sort_order ASC, created_at ASC`,
      [event.id]
    ),
    query(
      `SELECT tv.id, tv.type, tv.name, tv.description, tv.price_cents, tv.capacity,
              tv.reserved_count, tv.sold_count, tv.departure_at, tv.return_at,
              tv.allow_without_ticket, tv.active,
              COALESCE(
                (SELECT json_agg(tr ORDER BY tr.sort_order ASC, tr.city ASC)
                 FROM transport_routes tr WHERE tr.vehicle_id = tv.id AND tr.active = true),
                '[]'::json
              ) AS routes
       FROM transport_vehicles tv
       WHERE tv.event_id = $1 AND tv.active = true
       ORDER BY tv.type ASC, tv.created_at ASC`,
      [event.id]
    ),
    query<{ service_fee_bps: number }>(
      "SELECT service_fee_bps FROM site_settings WHERE id = 1 LIMIT 1"
    ),
  ]);

  return NextResponse.json({
    configured: true,
    event,
    categories: catRes.rows.map((c) => ({
      ...c,
      available: Math.max(0, c.capacity - c.reserved_count - c.sold_count),
    })),
    transports: vehRes.rows.map((v) => ({
      ...v,
      available: Math.max(0, v.capacity - v.reserved_count - v.sold_count),
    })),
    serviceFeeBps: settingsRes.rows[0]?.service_fee_bps ?? 0,
  });
}
