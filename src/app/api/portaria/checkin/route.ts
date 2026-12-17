import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction, requireStaffSession } from "@/lib/auth";
import { isDatabaseConfigured, query } from "@/lib/db";
import { formatDateTimeSP } from "@/lib/format";
import { hashLookup } from "@/lib/security";

const checkinSchema = z
  .object({
    qrToken: z.string().trim().min(1).optional(),
    code: z.string().trim().min(1).optional(),
  })
  .refine((d) => Boolean(d.qrToken || d.code), "Informe o QR Code ou código do ingresso.");

export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireStaffSession(["admin", "portaria"]);
  } catch (err) {
    const status = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: "Acesso restrito à equipe." }, { status });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  const { qrToken, code } = parsed.data;
  const whereClause = qrToken ? "t.qr_token_hash = $1" : "UPPER(t.code) = UPPER($1)";
  const lookupParam = qrToken ? hashLookup(qrToken) : code!;

  // Baixa atômica: apenas 1 requisição pode mudar status de 'valid' para 'used'
  const updateRes = await query<{
    id: string;
    code: string;
    ticket_type: "entry" | "transport";
    holder_name: string;
    holder_cpf_masked: string;
    used_at: Date;
    event_id: string;
    ticket_category_id: string | null;
    transport_vehicle_id: string | null;
    transport_route_id: string | null;
  }>(
    `UPDATE tickets t
     SET status = 'used', used_at = NOW(), used_by_staff_id = $2
     WHERE ${whereClause} AND t.status = 'valid'
     RETURNING t.id, t.code, t.ticket_type, t.holder_name, t.holder_cpf_masked, t.used_at,
               t.event_id, t.ticket_category_id, t.transport_vehicle_id, t.transport_route_id`,
    [lookupParam, session.userId]
  );

  if (updateRes.rows[0]) {
    const t = updateRes.rows[0];
    const detailsRes = await query<{
      event_title: string;
      category_name: string | null;
      vehicle_name: string | null;
      route_city: string | null;
      boarding_point: string | null;
    }>(
      `SELECT
        e.title AS event_title,
        tc.name AS category_name,
        tv.name AS vehicle_name,
        tr.city AS route_city,
        tr.boarding_point
       FROM events e
       LEFT JOIN ticket_categories tc ON tc.id = $2
       LEFT JOIN transport_vehicles tv ON tv.id = $3
       LEFT JOIN transport_routes tr ON tr.id = $4
       WHERE e.id = $1`,
      [t.event_id, t.ticket_category_id, t.transport_vehicle_id, t.transport_route_id]
    );

    const details = detailsRes.rows[0];

    await logAdminAction({
      staffUserId: session.userId,
      action: "ticket_checkin_success",
      entityType: "tickets",
      entityId: t.id,
      details: { code: t.code, ticketType: t.ticket_type },
      ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });

    return NextResponse.json({
      allowed: true,
      status: "valid",
      ticket: {
        code: t.code,
        ticketType: t.ticket_type,
        holderName: t.holder_name,
        holderCpfMasked: t.holder_cpf_masked,
        eventTitle: details?.event_title ?? "",
        categoryOrVehicle:
          t.ticket_type === "entry"
            ? details?.category_name ?? "Ingresso"
            : `${details?.vehicle_name ?? "Transporte"} (${details?.route_city ?? ""} - ${details?.boarding_point ?? ""})`,
        usedAtFormatted: formatDateTimeSP(t.used_at),
      },
    });
  }

  // Se não atualizou, verifica motivo exato (já utilizado, cancelado ou inexistente)
  const existingRes = await query<{
    id: string;
    code: string;
    ticket_type: "entry" | "transport";
    holder_name: string;
    holder_cpf_masked: string;
    status: string;
    used_at: Date | null;
    event_title: string;
    category_name: string | null;
    vehicle_name: string | null;
  }>(
    `SELECT t.id, t.code, t.ticket_type, t.holder_name, t.holder_cpf_masked, t.status, t.used_at,
            e.title AS event_title, tc.name AS category_name, tv.name AS vehicle_name
     FROM tickets t
     JOIN events e ON e.id = t.event_id
     LEFT JOIN ticket_categories tc ON tc.id = t.ticket_category_id
     LEFT JOIN transport_vehicles tv ON tv.id = t.transport_vehicle_id
     WHERE ${whereClause}
     LIMIT 1`,
    [lookupParam]
  );

  const existing = existingRes.rows[0];
  if (!existing) {
    return NextResponse.json(
      { allowed: false, status: "not_found", error: "QR Code ou código não encontrado." },
      { status: 404 }
    );
  }

  await logAdminAction({
    staffUserId: session.userId,
    action: "ticket_checkin_blocked",
    entityType: "tickets",
    entityId: existing.id,
    details: { code: existing.code, currentStatus: existing.status },
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });

  return NextResponse.json(
    {
      allowed: false,
      status: existing.status,
      error:
        existing.status === "used"
          ? `INGRESSO JÁ UTILIZADO em ${existing.used_at ? formatDateTimeSP(existing.used_at) : "horário anterior"}.`
          : "Ingresso cancelado.",
      ticket: {
        code: existing.code,
        ticketType: existing.ticket_type,
        holderName: existing.holder_name,
        holderCpfMasked: existing.holder_cpf_masked,
        eventTitle: existing.event_title,
        categoryOrVehicle:
          existing.ticket_type === "entry"
            ? existing.category_name ?? "Ingresso"
            : existing.vehicle_name ?? "Transporte",
        usedAtFormatted: existing.used_at ? formatDateTimeSP(existing.used_at) : null,
      },
    },
    { status: 409 }
  );
}
