import { NextRequest, NextResponse } from "next/server";
import { checkoutSchema } from "@/lib/checkout-domain";
import { CheckoutError, createOrderReservation } from "@/lib/orders-service";
import { isDatabaseConfigured } from "@/lib/db";
import { checkRateLimit } from "@/lib/security";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(`checkout:${ip}`, 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Muitas tentativas de reserva. Aguarde ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Banco de dados (DATABASE_URL) ainda não configurado para reservas." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados do pedido inválidos." },
      { status: 400 }
    );
  }

  try {
    const result = await createOrderReservation(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[checkout]", err);
    return NextResponse.json(
      { error: "Erro interno ao processar reserva." },
      { status: 500 }
    );
  }
}
