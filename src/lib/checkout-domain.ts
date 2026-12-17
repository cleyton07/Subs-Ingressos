import { z } from "zod";
import { normalizeCPF, validateCPF } from "./security";

export const checkoutItemTicketSchema = z.object({
  categoryId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutTransportSchema = z.object({
  vehicleId: z.string().uuid(),
  routeId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
});

export const checkoutSchema = z.object({
  eventId: z.string().uuid(),
  buyerName: z.string().trim().min(3, "Informe o nome completo.").max(140),
  buyerCpf: z
    .string()
    .trim()
    .refine((v) => validateCPF(v), "CPF inválido. Confira os dígitos."),
  buyerPhone: z
    .string()
    .trim()
    .refine((v) => {
      const d = v.replace(/\D/g, "");
      return d.length === 10 || d.length === 11;
    }, "Informe telefone com DDD (10 ou 11 dígitos)."),
  buyerEmail: z.string().trim().email("E-mail inválido.").max(160),
  buyerCity: z.string().trim().min(2, "Informe sua cidade.").max(100),
  tickets: z.array(checkoutItemTicketSchema).default([]),
  transport: checkoutTransportSchema.nullable().optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export interface PricedLineItem {
  unitPriceCents: number;
  quantity: number;
}

export function calculateOrderTotals(
  items: PricedLineItem[],
  serviceFeeBps: number
): { subtotalCents: number; feeCents: number; totalCents: number } {
  if (!Number.isInteger(serviceFeeBps) || serviceFeeBps < 0 || serviceFeeBps > 2000) {
    throw new Error("Taxa de serviço inválida.");
  }

  let subtotalCents = 0;
  for (const item of items) {
    if (!Number.isInteger(item.unitPriceCents) || item.unitPriceCents < 0) {
      throw new Error("Preço unitário inválido.");
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error("Quantidade inválida.");
    }
    subtotalCents += item.unitPriceCents * item.quantity;
  }

  const feeCents = Math.round((subtotalCents * serviceFeeBps) / 10_000);
  const totalCents = subtotalCents + feeCents;
  return { subtotalCents, feeCents, totalCents };
}

export function formatOrderNumber(seqSuffix: string): string {
  const now = new Date();
  const y = now.getUTCFullYear().toString().slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `SUB-${y}${m}${d}-${seqSuffix.toUpperCase()}`;
}

export function sanitizeBuyerData(input: CheckoutInput) {
  return {
    cpfDigits: normalizeCPF(input.buyerCpf),
    phoneDigits: input.buyerPhone.replace(/\D/g, ""),
    emailNormalized: input.buyerEmail.trim().toLowerCase(),
  };
}
