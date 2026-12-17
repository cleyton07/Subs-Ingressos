import crypto from "node:crypto";
import { cookies } from "next/headers";
import { isDatabaseConfigured, query } from "./db";

export type StaffRole = "admin" | "portaria";

export interface StaffSession {
  userId: string;
  name: string;
  email: string;
  role: StaffRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = "subverso_staff_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET deve possuir ao menos 32 caracteres.");
  }
  return secret;
}

export function createSessionToken(payload: Omit<StaffSession, "exp">): string {
  const session: StaffSession = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): StaffSession | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as StaffSession;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setStaffSessionCookie(payload: Omit<StaffSession, "exp">): Promise<void> {
  const token = createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearStaffSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getStaffSession(): Promise<StaffSession | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!raw) return null;
    const session = verifySessionToken(raw);
    if (!session) return null;

    if (isDatabaseConfigured()) {
      const res = await query<{ id: string; role: StaffRole; active: boolean; name: string; email: string }>(
        "SELECT id, role, active, name, email FROM staff_users WHERE id = $1 LIMIT 1",
        [session.userId]
      );
      const user = res.rows[0];
      if (!user || !user.active) return null;
      return {
        ...session,
        role: user.role,
        name: user.name,
        email: user.email,
      };
    }

    return session;
  } catch {
    return null;
  }
}

export async function requireStaffSession(
  allowedRoles: StaffRole[] = ["admin", "portaria"]
): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  if (!allowedRoles.includes(session.role)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function logAdminAction(params: {
  staffUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await query(
    `INSERT INTO admin_audit_logs (staff_user_id, action, entity_type, entity_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      params.staffUserId,
      params.action,
      params.entityType,
      params.entityId ?? null,
      JSON.stringify(params.details ?? {}),
      params.ipAddress ?? null,
    ]
  );
}
