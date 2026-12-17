import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured, query } from "@/lib/db";
import { checkRateLimit, verifyPassword } from "@/lib/security";
import { logAdminAction, setStaffSessionCookie, type StaffRole } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("E-mail inválido."),
  password: z.string().min(1, "Informe a senha."),
});

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Muitas tentativas de login. Aguarde ${rate.retryAfterSeconds}s e tente novamente.`,
      },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Banco de dados (DATABASE_URL) ainda não configurado neste ambiente." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const res = await query<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
    role: StaffRole;
    active: boolean;
  }>(
    "SELECT id, name, email, password_hash, role, active FROM staff_users WHERE email = $1 LIMIT 1",
    [email]
  );

  const user = res.rows[0];
  if (!user || !user.active || !verifyPassword(parsed.data.password, user.password_hash)) {
    await logAdminAction({
      staffUserId: user?.id ?? null,
      action: "staff_login_failed",
      entityType: "staff_users",
      entityId: user?.id ?? null,
      details: { email },
      ipAddress: ip,
    });
    return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
  }

  await setStaffSessionCookie({
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  await logAdminAction({
    staffUserId: user.id,
    action: "staff_login_success",
    entityType: "staff_users",
    entityId: user.id,
    details: { role: user.role },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    role: user.role,
    redirectTo: user.role === "portaria" ? "/portaria" : "/admin",
  });
}
