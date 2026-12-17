import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { routeSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const body = await req.json();
    const parsed = routeSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await query(
      `UPDATE transport_routes SET
        city = COALESCE($2, city),
        boarding_point = COALESCE($3, boarding_point),
        address_notes = COALESCE($4, address_notes),
        departure_time = COALESCE($5, departure_time),
        active = COALESCE($6, active),
        sort_order = COALESCE($7, sort_order)
      WHERE id = $1`,
      [
        id,
        d.city ?? null,
        d.boardingPoint ?? null,
        d.addressNotes ?? null,
        d.departureTime ?? null,
        d.active ?? null,
        d.sortOrder ?? null,
      ]
    );

    await logAdminAction({
      staffUserId: session.userId,
      action: "route_updated",
      entityType: "transport_routes",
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
    const used = await query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM order_items WHERE transport_route_id = $1",
      [id]
    );
    if (Number(used.rows[0]?.count ?? 0) > 0) {
      await query("UPDATE transport_routes SET active = false WHERE id = $1", [id]);
      return NextResponse.json({ ok: true, deactivated: true });
    }
    await query("DELETE FROM transport_routes WHERE id = $1", [id]);
    await logAdminAction({
      staffUserId: session.userId,
      action: "route_deleted",
      entityType: "transport_routes",
      entityId: id,
      ipAddress: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, deleted: true });
  });
}
