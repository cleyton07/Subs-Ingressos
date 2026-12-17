import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession, type StaffSession } from "./auth";
import { isDatabaseConfigured } from "./db";

export function getRequestIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return req.headers.get("x-real-ip");
}

export async function withAdminGuard(
  handler: (session: StaffSession) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const session = await requireStaffSession(["admin"]);
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "DATABASE_URL não configurada neste ambiente." },
        { status: 503 }
      );
    }
    return await handler(session);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Acesso restrito a administradores." }, { status: 403 });
      }
    }
    console.error("[admin-api]", err);
    return NextResponse.json({ error: "Erro interno no servidor." }, { status: 500 });
  }
}
