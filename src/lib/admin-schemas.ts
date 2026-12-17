import { z } from "zod";

export const eventSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Slug deve conter apenas letras minúsculas, números e hífen."),
  title: z.string().trim().min(3).max(160),
  editionLabel: z.string().trim().min(1).max(60).default("EVENTO"),
  subtitle: z.string().trim().max(240).default(""),
  description: z.string().trim().max(5000).default(""),
  status: z.enum(["draft", "published", "ended", "cancelled"]).default("draft"),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  venueName: z.string().trim().min(2).max(160),
  fullAddress: z.string().trim().min(2).max(300),
  ageRating: z.string().trim().min(1).max(40).default("18+"),
  djs: z.array(z.string().trim().min(1)).default([]),
  rules: z.array(z.string().trim().min(1)).default([]),
  bannerUrl: z.string().trim().url().nullable().optional(),
  featured: z.boolean().default(false),
});

export const categorySchema = z.object({
  eventId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(""),
  priceCents: z.number().int().min(0),
  capacity: z.number().int().min(0),
  maxPerCpf: z.number().int().min(1).max(20).default(2),
  maxPerOrder: z.number().int().min(1).max(20).default(4),
  salesStartAt: z.string().datetime({ offset: true }).nullable().optional(),
  salesEndAt: z.string().datetime({ offset: true }).nullable().optional(),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const vehicleSchema = z.object({
  eventId: z.string().uuid(),
  type: z.enum(["bus", "van"]),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(""),
  priceCents: z.number().int().min(0),
  capacity: z.number().int().min(0),
  departureAt: z.string().datetime({ offset: true }).nullable().optional(),
  returnAt: z.string().datetime({ offset: true }).nullable().optional(),
  allowWithoutTicket: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const routeSchema = z.object({
  vehicleId: z.string().uuid(),
  city: z.string().trim().min(2).max(100),
  boardingPoint: z.string().trim().min(2).max(200),
  addressNotes: z.string().trim().max(300).default(""),
  departureTime: z.string().trim().min(1).max(60),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const siteSettingsSchema = z.object({
  brandName: z.string().trim().min(2).max(100),
  logoUrl: z.string().trim().url().nullable().optional(),
  instagramUrl: z.string().trim().url(),
  contactEmail: z.string().trim().min(3).max(160),
  contactWhatsApp: z.string().trim().min(3).max(60),
  pixExpirationMinutes: z.number().int().min(5).max(120),
  receiptHoldMinutes: z.number().int().min(5).max(120),
  serviceFeeBps: z.number().int().min(0).max(2000),
  privacyPolicyText: z.string().trim().max(10000).nullable().optional(),
});

export function computeAvailableStock(
  capacity: number,
  reservedCount: number,
  soldCount: number
): number {
  return Math.max(0, capacity - reservedCount - soldCount);
}
