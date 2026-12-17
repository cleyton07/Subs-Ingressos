import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { buildCsvReport } from "@/lib/csv";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatCentsToBRL, formatDateTimeSP } from "@/lib/format";

export async function GET(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const type = req.nextUrl.searchParams.get("type") || "buyers";
    const eventId = req.nextUrl.searchParams.get("eventId") || null;

    let csv = "";
    let filename = `subverso-${type}.csv`;

    if (type === "buyers") {
      const res = await query(
        `SELECT o.order_number, o.buyer_name, o.buyer_cpf_masked, o.buyer_phone_masked,
                o.buyer_email, o.buyer_city, o.total_cents, o.status, o.created_at, e.title AS event_title
         FROM orders o
         JOIN events e ON e.id = o.event_id
         ${eventId ? "WHERE o.event_id = $1" : ""}
         ORDER BY o.created_at DESC`,
        eventId ? [eventId] : []
      );
      csv = buildCsvReport(
        ["Pedido", "Evento", "Comprador", "CPF", "Telefone", "E-mail", "Cidade", "Total", "Status", "Data (SP)"],
        res.rows.map((r) => [
          r.order_number,
          r.event_title,
          r.buyer_name,
          r.buyer_cpf_masked,
          r.buyer_phone_masked,
          r.buyer_email,
          r.buyer_city,
          formatCentsToBRL(Number(r.total_cents)),
          r.status,
          formatDateTimeSP(r.created_at),
        ])
      );
    } else if (type === "passengers") {
      const res = await query(
        `SELECT t.code, t.holder_name, t.holder_cpf_masked, t.status,
                tv.type AS vehicle_type, tv.name AS vehicle_name,
                tr.city, tr.boarding_point, tr.departure_time, e.title AS event_title
         FROM tickets t
         JOIN events e ON e.id = t.event_id
         JOIN transport_vehicles tv ON tv.id = t.transport_vehicle_id
         LEFT JOIN transport_routes tr ON tr.id = t.transport_route_id
         WHERE t.ticket_type = 'transport'
         ${eventId ? "AND t.event_id = $1" : ""}
         ORDER BY tr.city ASC, tv.name ASC, t.holder_name ASC`,
        eventId ? [eventId] : []
      );
      csv = buildCsvReport(
        ["Código", "Evento", "Passageiro", "CPF", "Tipo", "Veículo", "Cidade", "Embarque", "Saída", "Status"],
        res.rows.map((r) => [
          r.code,
          r.event_title,
          r.holder_name,
          r.holder_cpf_masked,
          r.vehicle_type,
          r.vehicle_name,
          r.city ?? "",
          r.boarding_point ?? "",
          r.departure_time ?? "",
          r.status,
        ])
      );
    } else if (type === "tickets") {
      const res = await query(
        `SELECT t.code, t.ticket_type, t.holder_name, t.holder_cpf_masked, t.status, t.used_at,
                e.title AS event_title, tc.name AS category_name
         FROM tickets t
         JOIN events e ON e.id = t.event_id
         LEFT JOIN ticket_categories tc ON tc.id = t.ticket_category_id
         ${eventId ? "WHERE t.event_id = $1" : ""}
         ORDER BY t.created_at DESC`,
        eventId ? [eventId] : []
      );
      csv = buildCsvReport(
        ["Código", "Evento", "Tipo", "Categoria", "Titular", "CPF", "Status", "Utilizado em (SP)"],
        res.rows.map((r) => [
          r.code,
          r.event_title,
          r.ticket_type,
          r.category_name ?? "",
          r.holder_name,
          r.holder_cpf_masked,
          r.status,
          r.used_at ? formatDateTimeSP(r.used_at) : "",
        ])
      );
    } else {
      const res = await query(
        `SELECT e.title, e.status,
                COALESCE(SUM(o.total_cents) FILTER (WHERE o.status = 'paid'), 0) AS revenue_cents,
                COUNT(o.id) FILTER (WHERE o.status = 'paid') AS paid_orders
         FROM events e
         LEFT JOIN orders o ON o.event_id = e.id
         GROUP BY e.id
         ORDER BY e.created_at DESC`
      );
      filename = "subverso-resumo-eventos.csv";
      csv = buildCsvReport(
        ["Evento", "Status", "Pedidos Confirmados", "Faturamento"],
        res.rows.map((r) => [
          r.title,
          r.status,
          r.paid_orders,
          formatCentsToBRL(Number(r.revenue_cents)),
        ])
      );
    }

    await logAdminAction({
      staffUserId: session.userId,
      action: "report_exported",
      entityType: "reports",
      details: { type, eventId },
      ipAddress: getRequestIp(req),
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  });
}
