import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { vehicleSchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const body = await req.json();
    const parsed = vehicleSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.capacity !== undefined) {
      const check = await query<{ reserved_count: number; sold_count: number }>(
        "SELECT reserved_count, sold_count FROM transport_vehicles WHERE id = $1",
        [id]
      );
      const row = check.rows[0];
      if (!row) {
        return NextResponse.json({ error: "Veículo não encontrado." }, { status: 404 });
      }
      if (d.capacity < row.reserved_count + row.sold_count) {
        return NextResponse.json(
          {
            error: `Capacidade não pode ser menor que reservados + vendidos (${row.reserved_count + row.sold_count}).`,
          },
          { status: 409 }
        );
      }
    }

    await query(
      `UPDATE transport_vehicles SET
        name = COALESCE($2, name),
        description = COALESCE($3, description),
        price_cents = COALESCE($4, price_cents),
        capacity = COALESCE($5, capacity),
        departure_at = COALESCE($6, departure_at),
        return_at = COALESCE($7, return_at),
        allow_without_ticket = COALESCE($8, allow_without_ticket),
        active = COALESCE($9, active)
      WHERE id = $1`,
      [
        id,
        d.name ?? null,
        d.description ?? null,
        d.priceCents ?? null,
        d.capacity ?? null,
        d.departureAt ?? null,
        d.returnAt ?? null,
        d.allowWithoutTicket ?? null,
        d.active ?? null,
      ]
    );

    await logAdminAction({
      staffUserId: session.userId,
      action: "transport_updated",
      entityType: "transport_vehicles",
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
      "SELECT COUNT(*)::text AS count FROM order_items WHERE transport_vehicle_id = $1",
      [id]
    );
    if (Number(used.rows[0]?.count ?? 0) > 0) {
      await query("UPDATE transport_vehicles SET active = false WHERE id = $1", [id]);
      return NextResponse.json({ ok: true, deactivated: true });
    }
    await query("DELETE FROM transport_vehicles WHERE id = $1", [id]);
    await logAdminAction({
      staffUserId: session.userId,
      action: "transport_deleted",
      entityType: "transport_vehicles",
      entityId: id,
      ipAddress: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, deleted: true });
  });
}
