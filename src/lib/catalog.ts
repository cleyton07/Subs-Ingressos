import { isDatabaseConfigured, query } from "./db";
import { formatCentsToBRL, SAO_PAULO_TIMEZONE } from "./format";

export interface LineupArtist {
  name: string;
  style: string;
  time: string;
  photoUrl: string;
}

export interface CatalogCategory {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  priceLabel: string;
  capacity: number;
  available: number;
  maxPerCpf: number;
  maxPerOrder: number;
  active: boolean;
}

export interface CatalogRoute {
  id: string;
  city: string;
  boardingPoint: string;
  departureTime: string;
  notes: string;
}

export interface CatalogTransport {
  id: string;
  type: "bus" | "van";
  name: string;
  description: string;
  priceCents: number;
  priceLabel: string;
  capacity: number;
  available: number;
  departureLabel: string;
  returnLabel: string;
  allowWithoutTicket: boolean;
  routes: CatalogRoute[];
}

export interface CatalogEvent {
  id: string;
  slug: string;
  title: string;
  editionLabel: string;
  subtitle: string;
  description: string;
  status: "draft" | "published" | "ended" | "cancelled";
  isDemo: boolean;
  dateLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  venueName: string;
  fullAddress: string;
  ageRating: string;
  bannerUrl: string;
  flyerUrl: string;
  galleryUrls: string[];
  djs: LineupArtist[];
  rules: string[];
  highlights: string[];
  featured: boolean;
  categories: CatalogCategory[];
  transports: CatalogTransport[];
}

export interface CatalogSettings {
  brandName: string;
  instagramUrl: string;
  contactEmail: string;
  contactWhatsApp: string;
  serviceFeeBps: number;
}

function formatDateLabel(startsAt: Date | null): string {
  if (!startsAt) return "[PREENCHER DATA]";
  const d = new Date(startsAt);
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIMEZONE,
    weekday: "long",
  }).format(d);
  const datePart = new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  return `${weekday}, ${datePart}`;
}

function formatHourShort(dt: Date | null): string {
  if (!dt) return "[PREENCHER]";
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(dt));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return minute === 0 ? `${hour}h` : `${hour}h${String(minute).padStart(2, "0")}`;
}

function normalizeDjs(raw: unknown): LineupArtist[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    if (typeof item === "string") {
      return {
        name: item,
        style: "Line-up oficial",
        time: "A definir",
        photoUrl: idx % 2 === 0 ? "/demo/artist-mc-vermelho.jpg" : "/demo/artist-dj-kaique.jpg",
      };
    }
    const obj = item as Record<string, unknown>;
    return {
      name: String(obj.name ?? "Atração"),
      style: String(obj.style ?? "Line-up"),
      time: String(obj.time ?? ""),
      photoUrl: String(obj.photoUrl ?? "/demo/artist-mc-vermelho.jpg"),
    };
  });
}

function isDemoAllowed(): boolean {
  if (process.env.DISABLE_DEMO_EVENTS === "true") return false;
  if (process.env.VERCEL_ENV === "production" && process.env.ALLOW_DEMO_EVENT !== "true") {
    return false;
  }
  return true;
}

export async function getPublishedCatalog(): Promise<{
  settings: CatalogSettings;
  events: CatalogEvent[];
}> {
  const defaultSettings: CatalogSettings = {
    brandName: "SUBVERSO ROOF",
    instagramUrl: "https://www.instagram.com/subversoroof/",
    contactEmail: "[PREENCHER E-MAIL DE CONTATO]",
    contactWhatsApp: "[PREENCHER WHATSAPP DE ATENDIMENTO]",
    serviceFeeBps: 0,
  };

  if (!isDatabaseConfigured()) {
    return { settings: defaultSettings, events: [] };
  }

  const [settingsRes, eventsRes] = await Promise.all([
    query<{
      brand_name: string;
      instagram_url: string;
      contact_email: string;
      contact_whatsapp: string;
      service_fee_bps: number;
    }>("SELECT brand_name, instagram_url, contact_email, contact_whatsapp, service_fee_bps FROM site_settings WHERE id = 1 LIMIT 1"),
    query<{
      id: string;
      slug: string;
      title: string;
      edition_label: string;
      subtitle: string;
      description: string;
      status: "draft" | "published" | "ended" | "cancelled";
      is_demo: boolean;
      starts_at: Date | null;
      ends_at: Date | null;
      venue_name: string;
      full_address: string;
      age_rating: string;
      djs: unknown;
      rules: unknown;
      highlights: unknown;
      banner_url: string | null;
      gallery_urls: unknown;
      featured: boolean;
    }>(
      `SELECT * FROM events
       WHERE status = 'published'
         ${isDemoAllowed() ? "" : "AND is_demo = FALSE"}
       ORDER BY featured DESC, starts_at ASC NULLS LAST, created_at DESC`
    ),
  ]);

  const s = settingsRes.rows[0];
  const settings: CatalogSettings = s
    ? {
        brandName: s.brand_name,
        instagramUrl: s.instagram_url,
        contactEmail: s.contact_email,
        contactWhatsApp: s.contact_whatsapp,
        serviceFeeBps: s.service_fee_bps,
      }
    : defaultSettings;

  const events: CatalogEvent[] = await Promise.all(
    eventsRes.rows.map(async (ev) => {
      const [catRes, vehRes] = await Promise.all([
        query<{
          id: string;
          name: string;
          description: string;
          price_cents: number;
          capacity: number;
          reserved_count: number;
          sold_count: number;
          max_per_cpf: number;
          max_per_order: number;
          active: boolean;
        }>(
          `SELECT * FROM ticket_categories
           WHERE event_id = $1 AND active = true
           ORDER BY sort_order ASC, created_at ASC`,
          [ev.id]
        ),
        query<{
          id: string;
          type: "bus" | "van";
          name: string;
          description: string;
          price_cents: number;
          capacity: number;
          reserved_count: number;
          sold_count: number;
          departure_at: Date | null;
          return_at: Date | null;
          allow_without_ticket: boolean;
          routes: unknown;
        }>(
          `SELECT tv.*,
             COALESCE(
               (SELECT json_agg(tr ORDER BY tr.sort_order ASC, tr.city ASC)
                FROM transport_routes tr WHERE tr.vehicle_id = tv.id AND tr.active = true),
               '[]'::json
             ) AS routes
           FROM transport_vehicles tv
           WHERE tv.event_id = $1 AND tv.active = true
           ORDER BY tv.type ASC, tv.created_at ASC`,
          [ev.id]
        ),
      ]);

      const gallery = Array.isArray(ev.gallery_urls)
        ? (ev.gallery_urls as string[])
        : [];

      return {
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        editionLabel: ev.edition_label,
        subtitle: ev.subtitle,
        description: ev.description,
        status: ev.status,
        isDemo: Boolean(ev.is_demo),
        dateLabel: formatDateLabel(ev.starts_at),
        startTimeLabel: formatHourShort(ev.starts_at),
        endTimeLabel: formatHourShort(ev.ends_at),
        venueName: ev.venue_name,
        fullAddress: ev.full_address,
        ageRating: ev.age_rating,
        bannerUrl: ev.banner_url || "/demo/hero-rooftop.jpg",
        flyerUrl: gallery[0] || ev.banner_url || "/demo/flyer-baile.jpg",
        galleryUrls: gallery.length ? gallery : ["/demo/flyer-baile.jpg", "/demo/gallery-1.jpg"],
        djs: normalizeDjs(ev.djs),
        rules: Array.isArray(ev.rules) ? (ev.rules as string[]) : [],
        highlights: Array.isArray(ev.highlights) ? (ev.highlights as string[]) : [],
        featured: ev.featured,
        categories: catRes.rows.map((c) => {
          const available = Math.max(0, c.capacity - c.reserved_count - c.sold_count);
          return {
            id: c.id,
            name: c.name,
            description: c.description,
            priceCents: c.price_cents,
            priceLabel: formatCentsToBRL(c.price_cents),
            capacity: c.capacity,
            available,
            maxPerCpf: c.max_per_cpf,
            maxPerOrder: c.max_per_order,
            active: c.active,
          };
        }),
        transports: vehRes.rows.map((v) => {
          const available = Math.max(0, v.capacity - v.reserved_count - v.sold_count);
          const routes = Array.isArray(v.routes)
            ? (v.routes as Array<Record<string, unknown>>).map((r) => ({
                id: String(r.id),
                city: String(r.city),
                boardingPoint: String(r.boarding_point),
                departureTime: String(r.departure_time),
                notes: String(r.address_notes ?? ""),
              }))
            : [];
          return {
            id: v.id,
            type: v.type,
            name: v.name,
            description: v.description,
            priceCents: v.price_cents,
            priceLabel: formatCentsToBRL(v.price_cents),
            capacity: v.capacity,
            available,
            departureLabel: v.departure_at ? `${formatHourShort(v.departure_at)} (conforme rota)` : "20h30 – 21h15",
            returnLabel: v.return_at ? formatHourShort(v.return_at) : "6h30",
            allowWithoutTicket: v.allow_without_ticket,
            routes,
          };
        }),
      };
    })
  );

  return { settings, events };
}

export async function getPublishedEventBySlug(slug: string): Promise<CatalogEvent | null> {
  const { events } = await getPublishedCatalog();
  return events.find((e) => e.slug === slug) ?? null;
}
