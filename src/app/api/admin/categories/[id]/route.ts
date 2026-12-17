import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { categorySchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const body = await req.json();
    const parsed = categorySchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.capacity !== undefined) {
      const check = await query<{ reserved_count: number; sold_count: number }>(
        "SELECT reserved_count, sold_count FROM ticket_categories WHERE id = $1",
        [id]
      );
      const row = check.rows[0];
      if (!row) {
        return NextResponse.json({ error: "Categoria não encontrada." }, { status: 404 });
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

    const res = await query(
      `UPDATE ticket_categories SET
        name = COALESCE($2, name),
        description = COALESCE($3, description),
        price_cents = COALESCE($4, price_cents),
        capacity = COALESCE($5, capacity),
        max_per_cpf = COALESCE($6, max_per_cpf),
        max_per_order = COALESCE($7, max_per_order),
        sales_start_at = COALESCE($8, sales_start_at),
        sales_end_at = COALESCE($9, sales_end_at),
        active = COALESCE($10, active),
        sort_order = COALESCE($11, sort_order)
      WHERE id = $1
      RETURNING id`,
      [
        id,
        d.name ?? null,
        d.description ?? null,
        d.priceCents ?? null,
        d.capacity ?? null,
        d.maxPerCpf ?? null,
        d.maxPerOrder ?? null,
        d.salesStartAt ?? null,
        d.salesEndAt ?? null,
        d.active ?? null,
        d.sortOrder ?? null,
      ]
    );

    if (!res.rowCount) {
      return NextResponse.json({ error: "Categoria não encontrada." }, { status: 404 });
    }

    await logAdminAction({
      staffUserId: session.userId,
      action: "category_updated",
      entityType: "ticket_categories",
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
      "SELECT COUNT(*)::text AS count FROM order_items WHERE ticket_category_id = $1",
      [id]
    );
    if (Number(used.rows[0]?.count ?? 0) > 0) {
      await query("UPDATE ticket_categories SET active = false WHERE id = $1", [id]);
      return NextResponse.json({ ok: true, deactivated: true });
    }
    await query("DELETE FROM ticket_categories WHERE id = $1", [id]);
    await logAdminAction({
      staffUserId: session.userId,
      action: "category_deleted",
      entityType: "ticket_categories",
      entityId: id,
      ipAddress: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, deleted: true });
  });
}
