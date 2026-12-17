import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { releaseExpiredOrders } from "@/lib/orders-service";

export async function POST(req: NextRequest) {
  const expected = process.env.CRON_SECRET || process.env.SESSION_SECRET;
  const authHeader = req.headers.get("authorization");

  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503 });
  }

  const releasedCount = await releaseExpiredOrders();
  return NextResponse.json({ ok: true, releasedCount });
}
