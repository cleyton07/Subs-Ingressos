import { NextRequest, NextResponse } from "next/server";
import { clearStaffSessionCookie, getStaffSession, logAdminAction } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getStaffSession();
  await clearStaffSessionCookie();

  if (session) {
    await logAdminAction({
      staffUserId: session.userId,
      action: "staff_logout",
      entityType: "staff_users",
      entityId: session.userId,
      ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });
  }

  return NextResponse.json({ ok: true });
}
