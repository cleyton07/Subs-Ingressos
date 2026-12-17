import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard } from "@/lib/admin-api";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  return withAdminGuard(async () => {
    const sp = req.nextUrl.searchParams;
    const eventId = sp.get("eventId")?.trim() || null;
    const status = sp.get("status")?.trim() || null;
    const city = sp.get("city")?.trim() || null;
    const dateFrom = sp.get("dateFrom")?.trim() || null;
    const dateTo = sp.get("dateTo")?.trim() || null;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (eventId) {
      params.push(eventId);
      conditions.push(`o.event_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }
    if (city) {
      params.push(`%${city}%`);
      conditions.push(`o.buyer_city ILIKE $${params.length}`);
    }
    if (dateFrom) {
      params.push(dateFrom);
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date >= $${params.length}::date`);
    }
    if (dateTo) {
      params.push(dateTo);
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date <= $${params.length}::date`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const res = await query(
      `SELECT
        o.id, o.order_number, o.event_id, o.buyer_name, o.buyer_cpf_masked,
        o.buyer_phone_masked, o.buyer_email, o.buyer_city,
        o.subtotal_cents, o.fee_cents, o.total_cents, o.status,
        o.expires_at, o.created_at,
        e.title AS event_title,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'id', oi.id,
            'item_type', oi.item_type,
            'quantity', oi.quantity,
            'unit_price_cents', oi.unit_price_cents,
            'total_cents', oi.total_cents,
            'category_name', tc.name,
            'vehicle_name', tv.name,
            'route_city', tr.city,
            'boarding_point', tr.boarding_point
          ))
          FROM order_items oi
          LEFT JOIN ticket_categories tc ON tc.id = oi.ticket_category_id
          LEFT JOIN transport_vehicles tv ON tv.id = oi.transport_vehicle_id
          LEFT JOIN transport_routes tr ON tr.id = oi.transport_route_id
          WHERE oi.order_id = o.id),
          '[]'::json
        ) AS items,
        (SELECT json_build_object('id', pr.id, 'status', pr.status, 'mime_type', pr.mime_type, 'review_reason', pr.review_reason)
         FROM payment_receipts pr WHERE pr.order_id = o.id ORDER BY pr.created_at DESC LIMIT 1) AS latest_receipt
      FROM orders o
      JOIN events e ON e.id = o.event_id
      ${where}
      ORDER BY o.created_at DESC
      LIMIT 200`,
      params
    );

    return NextResponse.json({ orders: res.rows });
  });
}
