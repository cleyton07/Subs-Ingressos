import { beforeAll, describe, expect, it, vi } from "vitest";

const { mockQuery, mockWithTransaction } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockWithTransaction: vi.fn(),
}));

vi.mock("../db", () => ({
  isDatabaseConfigured: () => true,
  query: mockQuery,
  withTransaction: mockWithTransaction,
}));

vi.mock("../tickets-email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../tickets-email")>();
  return {
    ...actual,
    sendOrderConfirmedEmail: vi.fn(async () => ({ sent: false, reason: "test-mock" })),
  };
});

import { createOrderReservation, releaseExpiredOrders } from "../orders-service";
import { confirmOrderPayment } from "../payment-fulfillment";
import { requireStaffSession } from "../auth";

beforeAll(() => {
  process.env.SESSION_SECRET = "stage7-test-session-secret-with-32-chars";
  process.env.DATA_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
});

describe("Etapa 7 - Fluxos Críticos, Concorrência, Idempotência e Segurança", () => {
  it("impede venda acima da capacidade em compras simultâneas pela última vaga", async () => {
    let reserved = 9;
    const capacity = 10;
    const sold = 0;

    // Simula trava de linha serializando as duas transações concorrentes
    let mutex = Promise.resolve();
    mockWithTransaction.mockImplementation(async (fn) => {
      const release = mutex;
      let unlock!: () => void;
      mutex = new Promise<void>((r) => {
        unlock = r;
      });
      await release;
      try {
        const fakeClient = {
          query: vi.fn(async (sql: string, params?: unknown[]) => {
            if (sql.includes("FROM orders") && sql.includes("expires_at <= NOW()")) {
              return { rows: [], rowCount: 0 };
            }
            if (sql.includes("pg_advisory_xact_lock")) {
              return { rows: [], rowCount: 1 };
            }
            if (sql.includes("FROM events WHERE id")) {
              return { rows: [{ id: "evt-1", status: "published" }], rowCount: 1 };
            }
            if (sql.includes("FROM site_settings")) {
              return { rows: [{ pix_expiration_minutes: 15, service_fee_bps: 0 }], rowCount: 1 };
            }
            if (sql.includes("FROM ticket_categories WHERE id = $1 FOR UPDATE")) {
              return {
                rows: [
                  {
                    id: "22222222-2222-4222-8222-222222222222",
                    event_id: "11111111-1111-4111-8111-111111111111",
                    name: "Pista",
                    price_cents: 5000,
                    capacity,
                    reserved_count: reserved,
                    sold_count: sold,
                    max_per_cpf: 2,
                    max_per_order: 4,
                    sales_start_at: null,
                    sales_end_at: null,
                    active: true,
                  },
                ],
                rowCount: 1,
              };
            }
            if (sql.includes("SUM(oi.quantity)")) {
              return { rows: [{ total: "0" }], rowCount: 1 };
            }
            if (sql.includes("UPDATE ticket_categories SET reserved_count = reserved_count +")) {
              reserved += Number(params?.[1] ?? 0);
              return { rows: [], rowCount: 1 };
            }
            if (sql.includes("INSERT INTO orders")) {
              return { rows: [{ id: "ord-1" }], rowCount: 1 };
            }
            return { rows: [], rowCount: 1 };
          }),
        };
        return await fn(fakeClient);
      } finally {
        unlock();
      }
    });

    const reqA = createOrderReservation({
      eventId: "11111111-1111-4111-8111-111111111111",
      buyerName: "Comprador A",
      buyerCpf: "52998224725",
      buyerPhone: "15991234567",
      buyerEmail: "a@exemplo.com",
      buyerCity: "Boituva",
      tickets: [{ categoryId: "22222222-2222-4222-8222-222222222222", quantity: 1 }],
    });

    const reqB = createOrderReservation({
      eventId: "11111111-1111-4111-8111-111111111111",
      buyerName: "Comprador B",
      buyerCpf: "11144477735",
      buyerPhone: "15991234568",
      buyerEmail: "b@exemplo.com",
      buyerCity: "Tatuí",
      tickets: [{ categoryId: "22222222-2222-4222-8222-222222222222", quantity: 1 }],
    });

    const results = await Promise.allSettled([reqA, reqB]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(reserved).toBe(10);
  });

  it("expira reserva pendente e devolve vagas ao estoque", async () => {
    let ticketReserved = 3;
    let orderStatus = "pending";

    mockWithTransaction.mockImplementationOnce(async (fn) => {
      const fakeClient = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes("FROM orders") && sql.includes("FOR UPDATE SKIP LOCKED")) {
            return { rows: [{ id: "ord-exp-1" }], rowCount: 1 };
          }
          if (sql.includes("FROM order_items")) {
            return {
              rows: [
                {
                  item_type: "ticket",
                  ticket_category_id: "cat-1",
                  transport_vehicle_id: null,
                  quantity: 2,
                },
              ],
              rowCount: 1,
            };
          }
          if (sql.includes("UPDATE ticket_categories")) {
            ticketReserved -= 2;
            return { rows: [], rowCount: 1 };
          }
          if (sql.includes("UPDATE orders") && sql.includes("status = 'expired'")) {
            orderStatus = "expired";
            return { rows: [], rowCount: 1 };
          }
          return { rows: [], rowCount: 0 };
        }),
      };
      return fn(fakeClient);
    });

    const released = await releaseExpiredOrders();
    expect(released).toBe(1);
    expect(ticketReserved).toBe(1);
    expect(orderStatus).toBe("expired");
  });

  it("ignora webhook duplicado sem gerar ingressos repetidos e envia pagamento expirado para refund_review", async () => {
    const seenEvents = new Set<string>();
    let insertedTickets = 0;

    mockWithTransaction.mockImplementation(async (fn) => {
      const fakeClient = {
        query: vi.fn(async (sql: string, params?: unknown[]) => {
          if (sql.includes("INSERT INTO webhook_events")) {
            const evtId = String(params?.[1]);
            if (seenEvents.has(evtId)) {
              return { rows: [], rowCount: 0 };
            }
            seenEvents.add(evtId);
            return { rows: [{ id: "wh-1" }], rowCount: 1 };
          }
          if (sql.includes("FROM orders WHERE id = $1 FOR UPDATE")) {
            return {
              rows: [
                {
                  id: "ord-1",
                  order_number: "SUB-261217-ABC",
                  event_id: "evt-1",
                  buyer_name: "Ana",
                  buyer_cpf_masked: "***.982.247-**",
                  total_cents: 5000,
                  status: params?.[0] === "ord-expired" ? "expired" : "pending",
                },
              ],
              rowCount: 1,
            };
          }
          if (sql.includes("FROM order_items")) {
            return {
              rows: [
                {
                  id: "oi-1",
                  item_type: "ticket",
                  ticket_category_id: "cat-1",
                  transport_vehicle_id: null,
                  transport_route_id: null,
                  quantity: 1,
                },
              ],
              rowCount: 1,
            };
          }
          if (sql.includes("INSERT INTO tickets")) {
            insertedTickets += 1;
            return { rows: [], rowCount: 1 };
          }
          return { rows: [], rowCount: 1 };
        }),
      };
      return fn(fakeClient);
    });

    const first = await confirmOrderPayment({
      orderId: "ord-1",
      provider: "mercadopago",
      externalPaymentId: "mp-100",
      verifiedAmountCents: 5000,
      webhookEvent: {
        externalEventId: "evt-mp-100",
        paymentId: "mp-100",
        payloadHash: "hash-1",
      },
    });
    expect(first.outcome).toBe("confirmed");
    expect(insertedTickets).toBe(1);

    const duplicate = await confirmOrderPayment({
      orderId: "ord-1",
      provider: "mercadopago",
      externalPaymentId: "mp-100",
      verifiedAmountCents: 5000,
      webhookEvent: {
        externalEventId: "evt-mp-100",
        paymentId: "mp-100",
        payloadHash: "hash-1",
      },
    });
    expect(duplicate.outcome).toBe("duplicate_webhook");
    expect(insertedTickets).toBe(1);

    const latePayment = await confirmOrderPayment({
      orderId: "ord-expired",
      provider: "mercadopago",
      externalPaymentId: "mp-200",
      verifiedAmountCents: 5000,
      webhookEvent: {
        externalEventId: "evt-mp-200",
        paymentId: "mp-200",
        payloadHash: "hash-2",
      },
    });
    expect(latePayment.outcome).toBe("refund_review");
    expect(insertedTickets).toBe(1);
  });

  it("bloqueia acesso sem autenticação às rotas protegidas de admin e portaria", async () => {
    await expect(requireStaffSession(["admin"])).rejects.toThrow("UNAUTHORIZED");
    await expect(requireStaffSession(["admin", "portaria"])).rejects.toThrow("UNAUTHORIZED");
  });

  it("valida totais do evento exemplo (ingresso + ônibus = R$ 290,00; ingresso + van = R$ 300,00) e bloqueia cobrança", async () => {
    const { calculateOrderTotals } = await import("../checkout-domain");
    const { formatCentsToBRL } = await import("../format");

    const busCombo = calculateOrderTotals(
      [
        { unitPriceCents: 18000, quantity: 1 },
        { unitPriceCents: 11000, quantity: 1 },
      ],
      0
    );
    expect(busCombo.totalCents).toBe(29000);
    expect(formatCentsToBRL(busCombo.totalCents).replace(/\u00a0/g, " ")).toBe("R$ 290,00");

    const vanCombo = calculateOrderTotals(
      [
        { unitPriceCents: 18000, quantity: 1 },
        { unitPriceCents: 12000, quantity: 1 },
      ],
      0
    );
    expect(vanCombo.totalCents).toBe(30000);
    expect(formatCentsToBRL(vanCombo.totalCents).replace(/\u00a0/g, " ")).toBe("R$ 300,00");
  });
});
