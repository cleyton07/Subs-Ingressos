export type EventStatus = "draft" | "published" | "ended" | "cancelled";

export interface TicketCategoryView {
  id: string;
  name: string;
  description: string;
  priceCents: number | null;
  priceLabel: string;
  maxPerCpf: number;
  maxPerOrder: number;
  active: boolean;
  salesWindowLabel: string;
}

export interface TransportRouteView {
  id: string;
  city: string;
  boardingPoint: string;
  departureTime: string;
  notes: string;
}

export interface TransportVehicleView {
  id: string;
  type: "bus" | "van";
  name: string;
  description: string;
  priceCents: number | null;
  priceLabel: string;
  departureLabel: string;
  returnLabel: string;
  allowWithoutTicket: boolean;
  routes: TransportRouteView[];
}

export interface EventView {
  id: string;
  slug: string;
  title: string;
  editionLabel: string;
  subtitle: string;
  description: string;
  status: EventStatus;
  dateLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  venueName: string;
  fullAddress: string;
  ageRating: string;
  djs: string[];
  rules: string[];
  flyerLabel: string;
  featured: boolean;
  categories: TicketCategoryView[];
  transports: TransportVehicleView[];
  gallery: { id: string; caption: string; label: string }[];
}

export interface SiteConfig {
  brandName: string;
  instagramHandle: string;
  instagramUrl: string;
  contactEmail: string;
  contactWhatsApp: string;
  heroTagline: string;
  heroNote: string;
}

export const SITE_CONFIG: SiteConfig = {
  brandName: "SUBVERSO ROOF",
  instagramHandle: "@subversoroof",
  instagramUrl: "https://www.instagram.com/subversoroof/",
  contactEmail: "[PREENCHER E-MAIL DE CONTATO]",
  contactWhatsApp: "[PREENCHER WHATSAPP DE ATENDIMENTO]",
  heroTagline: "BAILE • FUNK • ROOFTOP • CULTURA DE RUA",
  heroNote: "Sistema oficial de ingressos e transporte. Dados e lotes gerenciáveis no painel admin.",
};

export const INITIAL_TRANSPORT_ROUTES: TransportRouteView[] = [
  {
    id: "route-boituva",
    city: "Boituva",
    boardingPoint: "[PREENCHER PONTO DE EMBARQUE EM BOITUVA]",
    departureTime: "[PREENCHER HORÁRIO]",
    notes: "Rota editável no painel administrativo.",
  },
  {
    id: "route-tatui",
    city: "Tatuí",
    boardingPoint: "[PREENCHER PONTO DE EMBARQUE EM TATUÍ]",
    departureTime: "[PREENCHER HORÁRIO]",
    notes: "Rota editável no painel administrativo.",
  },
  {
    id: "route-capela",
    city: "Capela do Alto",
    boardingPoint: "[PREENCHER PONTO DE EMBARQUE EM CAPELA DO ALTO]",
    departureTime: "[PREENCHER HORÁRIO]",
    notes: "Rota editável no painel administrativo.",
  },
];

export const EVENTS_DATA: EventView[] = [
  {
    id: "evt-proximo",
    slug: "subverso-roof-proxima-edicao",
    title: "SUBVERSO ROOF — [PREENCHER NOME DA EDIÇÃO]",
    editionLabel: "PRÓXIMO EVENTO",
    subtitle: "[PREENCHER SUBTÍTULO / CONCEITO DO BAILE]",
    description:
      "[PREENCHER DESCRIÇÃO COMPLETA DO EVENTO, ESTRUTURA DE SOM, EXPERIÊNCIA NO ROOFTOP E INFORMAÇÕES GERAIS PARA O PÚBLICO.]",
    status: "published",
    dateLabel: "[PREENCHER DATA]",
    startTimeLabel: "[PREENCHER INÍCIO]",
    endTimeLabel: "[PREENCHER TÉRMINO]",
    venueName: "[PREENCHER NOME DO LOCAL]",
    fullAddress: "[PREENCHER ENDEREÇO COMPLETO — RUA, NÚMERO, BAIRRO, CIDADE/UF]",
    ageRating: "[PREENCHER CLASSIFICAÇÃO ETÁRIA]",
    djs: [
      "[PREENCHER DJ / ATRAÇÃO 1]",
      "[PREENCHER DJ / ATRAÇÃO 2]",
      "[PREENCHER DJ / ATRAÇÃO 3]",
      "[PREENCHER DJ / ATRAÇÃO 4]",
    ],
    rules: [
      "Obrigatória apresentação de documento oficial original com foto na portaria.",
      "Ingresso nominal e intransferível com validação única via QR Code.",
      "[PREENCHER REGRAS ADICIONAIS DE ENTRADA, VESTIMENTA OU OBJETOS PROIBIDOS]",
    ],
    flyerLabel: "[PREENCHER FLYER OFICIAL DO EVENTO]",
    featured: true,
    categories: [
      {
        id: "cat-pista",
        name: "Pista — [PREENCHER LOTE]",
        description: "[PREENCHER DESCRIÇÃO DA CATEGORIA PISTA]",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR]",
        maxPerCpf: 2,
        maxPerOrder: 4,
        active: true,
        salesWindowLabel: "[PREENCHER INÍCIO E FIM DAS VENDAS]",
      },
      {
        id: "cat-vip",
        name: "VIP — [PREENCHER LOTE]",
        description: "[PREENCHER DESCRIÇÃO DA CATEGORIA VIP]",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR]",
        maxPerCpf: 2,
        maxPerOrder: 4,
        active: true,
        salesWindowLabel: "[PREENCHER INÍCIO E FIM DAS VENDAS]",
      },
    ],
    transports: [
      {
        id: "tr-bus",
        type: "bus",
        name: "Ônibus Oficial SUBVERSO",
        description: "Ida e volta com embarque nas cidades cadastradas e lista de passageiros via QR Code.",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR ÔNIBUS]",
        departureLabel: "[PREENCHER HORÁRIO DE SAÍDA]",
        returnLabel: "[PREENCHER HORÁRIO DE RETORNO]",
        allowWithoutTicket: true,
        routes: INITIAL_TRANSPORT_ROUTES,
      },
      {
        id: "tr-van",
        type: "van",
        name: "Van Executiva SUBVERSO",
        description: "Vagas limitadas com embarque rápido nas rotas cadastradas.",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR VAN]",
        departureLabel: "[PREENCHER HORÁRIO DE SAÍDA]",
        returnLabel: "[PREENCHER HORÁRIO DE RETORNO]",
        allowWithoutTicket: false,
        routes: INITIAL_TRANSPORT_ROUTES,
      },
    ],
    gallery: [
      { id: "gal-1", caption: "[PREENCHER LEGENDA FOTO 1]", label: "[PREENCHER FOTO 1]" },
      { id: "gal-2", caption: "[PREENCHER LEGENDA FOTO 2]", label: "[PREENCHER FOTO 2]" },
      { id: "gal-3", caption: "[PREENCHER LEGENDA FOTO 3]", label: "[PREENCHER FOTO 3]" },
    ],
  },
  {
    id: "evt-edicao-2",
    slug: "subverso-roof-edicao-especial",
    title: "SUBVERSO ROOF — [PREENCHER EDIÇÃO 2]",
    editionLabel: "EM BREVE",
    subtitle: "[PREENCHER SUBTÍTULO DO EVENTO]",
    description: "[PREENCHER DESCRIÇÃO DO EVENTO CONFIGURÁVEL NO PAINEL ADMIN.]",
    status: "published",
    dateLabel: "[PREENCHER DATA]",
    startTimeLabel: "[PREENCHER INÍCIO]",
    endTimeLabel: "[PREENCHER TÉRMINO]",
    venueName: "[PREENCHER LOCAL]",
    fullAddress: "[PREENCHER ENDEREÇO COMPLETO]",
    ageRating: "[PREENCHER CLASSIFICAÇÃO]",
    djs: ["[PREENCHER LINE-UP]"],
    rules: [
      "Obrigatória apresentação de documento oficial original com foto.",
      "[PREENCHER REGRAS DO EVENTO]",
    ],
    flyerLabel: "[PREENCHER FLYER]",
    featured: false,
    categories: [
      {
        id: "cat-2-pista",
        name: "Pista — [PREENCHER LOTE]",
        description: "[PREENCHER DESCRIÇÃO]",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR]",
        maxPerCpf: 2,
        maxPerOrder: 4,
        active: true,
        salesWindowLabel: "[PREENCHER PERÍODO]",
      },
    ],
    transports: [
      {
        id: "tr-2-bus",
        type: "bus",
        name: "Ônibus Oficial SUBVERSO",
        description: "Transporte oficial ida e volta.",
        priceCents: null,
        priceLabel: "[PREENCHER VALOR ÔNIBUS]",
        departureLabel: "[PREENCHER SAÍDA]",
        returnLabel: "[PREENCHER RETORNO]",
        allowWithoutTicket: true,
        routes: INITIAL_TRANSPORT_ROUTES,
      },
    ],
    gallery: [
      { id: "gal-2-1", caption: "[PREENCHER FOTO]", label: "[PREENCHER FOTO]" },
    ],
  },
];

export const PREVIOUS_GALLERY = [
  {
    id: "prev-1",
    edition: "[PREENCHER EDIÇÃO ANTERIOR 1]",
    date: "[PREENCHER DATA]",
    label: "[PREENCHER FOTO DE COBERTURA 1]",
  },
  {
    id: "prev-2",
    edition: "[PREENCHER EDIÇÃO ANTERIOR 2]",
    date: "[PREENCHER DATA]",
    label: "[PREENCHER FOTO DE COBERTURA 2]",
  },
  {
    id: "prev-3",
    edition: "[PREENCHER EDIÇÃO ANTERIOR 3]",
    date: "[PREENCHER DATA]",
    label: "[PREENCHER FOTO DE COBERTURA 3]",
  },
  {
    id: "prev-4",
    edition: "[PREENCHER EDIÇÃO ANTERIOR 4]",
    date: "[PREENCHER DATA]",
    label: "[PREENCHER FOTO DE COBERTURA 4]",
  },
];

export function getFeaturedEvent(): EventView {
  return EVENTS_DATA.find((e) => e.featured) ?? EVENTS_DATA[0];
}

export function getEventBySlug(slug: string): EventView | undefined {
  return EVENTS_DATA.find((e) => e.slug === slug);
}
