import { NextResponse } from "next/server";
import { withAdminGuard } from "@/lib/admin-api";
import { query } from "@/lib/db";

export async function GET() {
  return withAdminGuard(async () => {
    const [orderStats, ticketStats, transportStats, recentOrders, dailySales] = await Promise.all([
      query<{
        total_orders: string;
        paid_orders: string;
        pending_orders: string;
        revenue_cents: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_orders,
          COUNT(*) FILTER (WHERE status = 'paid')::text AS paid_orders,
          COUNT(*) FILTER (WHERE status IN ('pending', 'awaiting_review'))::text AS pending_orders,
          COALESCE(SUM(total_cents) FILTER (WHERE status = 'paid'), 0)::text AS revenue_cents
        FROM orders
      `),
      query<{
        sold: string;
        reserved: string;
        capacity: string;
      }>(`
        SELECT
          COALESCE(SUM(sold_count), 0)::text AS sold,
          COALESCE(SUM(reserved_count), 0)::text AS reserved,
          COALESCE(SUM(capacity), 0)::text AS capacity
        FROM ticket_categories
      `),
      query<{
        type: "bus" | "van";
        sold: string;
        reserved: string;
        capacity: string;
      }>(`
        SELECT
          type,
          COALESCE(SUM(sold_count), 0)::text AS sold,
          COALESCE(SUM(reserved_count), 0)::text AS reserved,
          COALESCE(SUM(capacity), 0)::text AS capacity
        FROM transport_vehicles
        GROUP BY type
      `),
      query(`
        SELECT
          o.id, o.order_number, o.buyer_name, o.buyer_cpf_masked,
          o.buyer_city, o.total_cents, o.status, o.created_at,
          e.title AS event_title
        FROM orders o
        JOIN events e ON e.id = o.event_id
        ORDER BY o.created_at DESC
        LIMIT 10
      `),
      query<{ day: string; revenue_cents: string; orders_count: string }>(`
        SELECT
          TO_CHAR(created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM') AS day,
          COALESCE(SUM(total_cents) FILTER (WHERE status = 'paid'), 0)::text AS revenue_cents,
          COUNT(*) FILTER (WHERE status = 'paid')::text AS orders_count
        FROM orders
        WHERE created_at >= NOW() - INTERVAL '14 days'
        GROUP BY 1, DATE(created_at AT TIME ZONE 'America/Sao_Paulo')
        ORDER BY DATE(created_at AT TIME ZONE 'America/Sao_Paulo') ASC
      `),
    ]);

    const bus = transportStats.rows.find((r) => r.type === "bus");
    const van = transportStats.rows.find((r) => r.type === "van");
    const tStats = ticketStats.rows[0];
    const oStats = orderStats.rows[0];

    return NextResponse.json({
      orders: {
        total: Number(oStats?.total_orders ?? 0),
        paid: Number(oStats?.paid_orders ?? 0),
        pending: Number(oStats?.pending_orders ?? 0),
        revenueCents: Number(oStats?.revenue_cents ?? 0),
      },
      tickets: {
        sold: Number(tStats?.sold ?? 0),
        reserved: Number(tStats?.reserved ?? 0),
        capacity: Number(tStats?.capacity ?? 0),
        available: Math.max(
          0,
          Number(tStats?.capacity ?? 0) - Number(tStats?.sold ?? 0) - Number(tStats?.reserved ?? 0)
        ),
      },
      transport: {
        bus: {
          sold: Number(bus?.sold ?? 0),
          reserved: Number(bus?.reserved ?? 0),
          capacity: Number(bus?.capacity ?? 0),
          available: Math.max(
            0,
            Number(bus?.capacity ?? 0) - Number(bus?.sold ?? 0) - Number(bus?.reserved ?? 0)
          ),
        },
        van: {
          sold: Number(van?.sold ?? 0),
          reserved: Number(van?.reserved ?? 0),
          capacity: Number(van?.capacity ?? 0),
          available: Math.max(
            0,
            Number(van?.capacity ?? 0) - Number(van?.sold ?? 0) - Number(van?.reserved ?? 0)
          ),
        },
      },
      recentOrders: recentOrders.rows,
      dailySales: dailySales.rows.map((d) => ({
        day: d.day,
        revenueCents: Number(d.revenue_cents),
        ordersCount: Number(d.orders_count),
      })),
    });
  });
}
