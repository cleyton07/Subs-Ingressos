import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAdminGuard, getRequestIp } from "@/lib/admin-api";
import { logAdminAction } from "@/lib/auth";
import { query } from "@/lib/db";
import { confirmOrderPayment, rejectOrderPayment } from "@/lib/payment-fulfillment";

const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminGuard(async (session) => {
    const { id } = await params;
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }

    if (parsed.data.action === "approve") {
      const orderRes = await query<{ total_cents: number }>(
        "SELECT total_cents FROM orders WHERE id = $1 LIMIT 1",
        [id]
      );
      const order = orderRes.rows[0];
      if (!order) {
        return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
      }

      const result = await confirmOrderPayment({
        orderId: id,
        provider: "manual",
        verifiedAmountCents: order.total_cents,
        staffUserId: session.userId,
      });

      await logAdminAction({
        staffUserId: session.userId,
        action: "order_manually_approved",
        entityType: "orders",
        entityId: id,
        details: { outcome: result.outcome },
        ipAddress: getRequestIp(req),
      });

      return NextResponse.json({ ok: true, outcome: result.outcome });
    }

    const reason = parsed.data.reason?.trim() || "";
    if (reason.length < 3) {
      return NextResponse.json(
        { error: "Informe o motivo da rejeição (mínimo 3 caracteres)." },
        { status: 400 }
      );
    }

    const rej = await rejectOrderPayment({
      orderId: id,
      staffUserId: session.userId,
      reason,
    });

    if (!rej.ok) {
      return NextResponse.json({ error: rej.error }, { status: 409 });
    }

    await logAdminAction({
      staffUserId: session.userId,
      action: "order_manually_rejected",
      entityType: "orders",
      entityId: id,
      details: { reason },
      ipAddress: getRequestIp(req),
    });

    return NextResponse.json({ ok: true });
  });
}
