import { NextRequest, NextResponse } from "next/server";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { categorySchema } from "@/lib/admin-schemas";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: NextRequest) {
  return withAdminGuard(async (session) => {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await query<{ id: string }>(
      `INSERT INTO ticket_categories (
        event_id, name, description, price_cents, capacity,
        max_per_cpf, max_per_order, sales_start_at, sales_end_at, active, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING id`,
      [
        d.eventId,
        d.name,
        d.description,
        d.priceCents,
        d.capacity,
        d.maxPerCpf,
        d.maxPerOrder,
        d.salesStartAt ?? null,
        d.salesEndAt ?? null,
        d.active,
        d.sortOrder,
      ]
    );

    const id = res.rows[0]?.id;
    await logAdminAction({
      staffUserId: session.userId,
      action: "category_created",
      entityType: "ticket_categories",
      entityId: id,
      details: { eventId: d.eventId, name: d.name, priceCents: d.priceCents, capacity: d.capacity },
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ id }, { status: 201 });
  });
}
