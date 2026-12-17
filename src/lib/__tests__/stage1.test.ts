import { describe, expect, it } from "vitest";
import { formatCentsToBRL, formatDateTimeSP, SAO_PAULO_TIMEZONE } from "../format";
import {
  EVENTS_DATA,
  INITIAL_TRANSPORT_ROUTES,
  getEventBySlug,
  getFeaturedEvent,
} from "../site-data";

describe("Etapa 1 - Formatação e Dados Iniciais", () => {
  it("formata valores inteiros em centavos para BRL", () => {
    expect(formatCentsToBRL(5000).replace(/\u00a0/g, " ")).toBe("R$ 50,00");
    expect(formatCentsToBRL(0).replace(/\u00a0/g, " ")).toBe("R$ 0,00");
    expect(() => formatCentsToBRL(-10)).toThrow();
    expect(() => formatCentsToBRL(12.5)).toThrow();
  });

  it("formata data/hora no fuso America/Sao_Paulo", () => {
    expect(SAO_PAULO_TIMEZONE).toBe("America/Sao_Paulo");
    const formatted = formatDateTimeSP("2026-12-17T18:00:00Z");
    expect(formatted).toContain("17/12/2026");
    expect(formatted).toContain("15:00");
  });

  it("retorna evento em destaque e resolve evento por slug", () => {
    const featured = getFeaturedEvent();
    expect(featured).toBeDefined();
    expect(getEventBySlug(featured.slug)?.id).toBe(featured.id);
    expect(getEventBySlug("slug-inexistente")).toBeUndefined();
    expect(EVENTS_DATA.length).toBeGreaterThanOrEqual(1);
  });

  it("inclui Boituva, Tatuí e Capela do Alto nas rotas iniciais", () => {
    const cities = INITIAL_TRANSPORT_ROUTES.map((r) => r.city);
    expect(cities).toEqual(["Boituva", "Tatuí", "Capela do Alto"]);
  });
});
