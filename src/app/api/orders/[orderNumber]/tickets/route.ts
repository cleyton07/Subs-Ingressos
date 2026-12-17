import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/lib/db";
import { decryptPII, hashLookup } from "@/lib/security";
import { generateQrDataUrl } from "@/lib/tickets-email";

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
  const orderRes = await query<{ id: string; status: string }>(
    "SELECT id, status FROM orders WHERE order_number = $1 AND access_token_hash = $2 LIMIT 1",
    [orderNumber, tokenHash]
  );

  const order = orderRes.rows[0];
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ tickets: [] });
  }

  const ticketsRes = await query<{
    id: string;
    ticket_type: "entry" | "transport";
    holder_name: string;
    holder_cpf_masked: string;
    code: string;
    qr_token_encrypted: string | null;
    status: string;
    event_title: string;
    starts_at: Date | null;
    venue_name: string;
    category_name: string | null;
    vehicle_name: string | null;
    route_city: string | null;
    boarding_point: string | null;
    departure_time: string | null;
  }>(
    `SELECT
      t.id, t.ticket_type, t.holder_name, t.holder_cpf_masked,
      t.code, t.qr_token_encrypted, t.status,
      e.title AS event_title, e.starts_at, e.venue_name,
      tc.name AS category_name,
      tv.name AS vehicle_name,
      tr.city AS route_city, tr.boarding_point, tr.departure_time
     FROM tickets t
     JOIN events e ON e.id = t.event_id
     LEFT JOIN ticket_categories tc ON tc.id = t.ticket_category_id
     LEFT JOIN transport_vehicles tv ON tv.id = t.transport_vehicle_id
     LEFT JOIN transport_routes tr ON tr.id = t.transport_route_id
     WHERE t.order_id = $1
     ORDER BY t.ticket_type ASC, t.created_at ASC`,
    [order.id]
  );

  const tickets = await Promise.all(
    ticketsRes.rows.map(async (t) => {
      const qrPayload = t.qr_token_encrypted ? decryptPII(t.qr_token_encrypted) : t.code;
      const qrDataUrl = await generateQrDataUrl(qrPayload);
      return {
        id: t.id,
        ticketType: t.ticket_type,
        holderName: t.holder_name,
        holderCpfMasked: t.holder_cpf_masked,
        code: t.code,
        status: t.status,
        eventTitle: t.event_title,
        startsAt: t.starts_at,
        venueName: t.venue_name,
        categoryName: t.category_name,
        vehicleName: t.vehicle_name,
        routeCity: t.route_city,
        boardingPoint: t.boarding_point,
        departureTime: t.departure_time,
        qrDataUrl,
      };
    })
  );

  return NextResponse.json({ tickets });
}
