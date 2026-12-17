import { describe, expect, it } from "vitest";
import {
  categorySchema,
  computeAvailableStock,
  eventSchema,
  routeSchema,
  vehicleSchema,
} from "../admin-schemas";
import { buildCsvReport } from "../csv";

describe("Etapa 3 - Admin, Estoque e Exportação CSV", () => {
  it("calcula estoque disponível corretamente sem ficar negativo", () => {
    expect(computeAvailableStock(100, 10, 40)).toBe(50);
    expect(computeAvailableStock(100, 60, 40)).toBe(0);
    expect(computeAvailableStock(10, 8, 5)).toBe(0);
  });

  it("valida schemas de evento, categoria, veículo e rota", () => {
    expect(
      eventSchema.safeParse({
        slug: "subverso-roof-vol-1",
        title: "SUBVERSO ROOF VOL 1",
        venueName: "Rooftop Central",
        fullAddress: "Rua A, 100",
      }).success
    ).toBe(true);

    expect(
      eventSchema.safeParse({
        slug: "Slug Invalido!",
        title: "Teste",
        venueName: "Local",
        fullAddress: "End",
      }).success
    ).toBe(false);

    expect(
      categorySchema.safeParse({
        eventId: "11111111-1111-4111-8111-111111111111",
        name: "Pista 1º Lote",
        priceCents: 5000,
        capacity: 200,
      }).success
    ).toBe(true);

    expect(
      vehicleSchema.safeParse({
        eventId: "11111111-1111-4111-8111-111111111111",
        type: "van",
        name: "Van 01",
        priceCents: 4500,
        capacity: 15,
      }).success
    ).toBe(true);

    expect(
      routeSchema.safeParse({
        vehicleId: "11111111-1111-4111-8111-111111111111",
        city: "Boituva",
        boardingPoint: "Praça Central",
        departureTime: "21:30",
      }).success
    ).toBe(true);
  });

  it("gera CSV com BOM UTF-8 e proteção contra injeção de fórmulas", () => {
    const csv = buildCsvReport(
      ["Nome", "Observação"],
      [
        ["João", "=1+1"],
        ["Maria", "@SUM(A1:A2)"],
      ]
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain(`"'@SUM(A1:A2)"`);
  });
});
