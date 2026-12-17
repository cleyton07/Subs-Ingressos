import { describe, expect, it } from "vitest";
import {
  calculateOrderTotals,
  checkoutSchema,
  formatOrderNumber,
} from "../checkout-domain";

describe("Etapa 4 - Checkout, Validação e Totais no Servidor", () => {
  it("calcula subtotal, taxa e total em centavos no servidor", () => {
    const res = calculateOrderTotals(
      [
        { unitPriceCents: 5000, quantity: 2 },
        { unitPriceCents: 3500, quantity: 1 },
      ],
      500 // 5%
    );
    expect(res.subtotalCents).toBe(13500);
    expect(res.feeCents).toBe(675);
    expect(res.totalCents).toBe(14175);
  });

  it("valida CPF, telefone com DDD e e-mail no checkoutSchema", () => {
    const valid = checkoutSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      buyerName: "Lucas Silva",
      buyerCpf: "529.982.247-25",
      buyerPhone: "(15) 99123-4567",
      buyerEmail: "lucas@exemplo.com",
      buyerCity: "Boituva",
      tickets: [
        { categoryId: "22222222-2222-4222-8222-222222222222", quantity: 1 },
      ],
    });
    expect(valid.success).toBe(true);

    const invalidCpf = checkoutSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      buyerName: "Lucas Silva",
      buyerCpf: "123.456.789-00",
      buyerPhone: "15991234567",
      buyerEmail: "lucas@exemplo.com",
      buyerCity: "Boituva",
      tickets: [
        { categoryId: "22222222-2222-4222-8222-222222222222", quantity: 1 },
      ],
    });
    expect(invalidCpf.success).toBe(false);

    const invalidPhone = checkoutSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      buyerName: "Lucas Silva",
      buyerCpf: "52998224725",
      buyerPhone: "991234567",
      buyerEmail: "lucas@exemplo.com",
      buyerCity: "Tatuí",
      tickets: [],
    });
    expect(invalidPhone.success).toBe(false);
  });

  it("gera número de pedido padronizado SUB-YYMMDD-XXXXXX", () => {
    const num = formatOrderNumber("ab12cd");
    expect(num).toMatch(/^SUB-\d{6}-AB12CD$/);
  });
});
