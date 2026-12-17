"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bus, Minus, Plus, Ticket, AlertCircle, Lock } from "lucide-react";
import type { TicketCategoryView, TransportVehicleView } from "@/lib/site-data";
import { formatCentsToBRL } from "@/lib/format";

interface EventPurchasePreviewProps {
  eventId: string;
  eventSlug: string;
  isDemo?: boolean;
  serviceFeeBps?: number;
  categories: TicketCategoryView[];
  transports: TransportVehicleView[];
}

export function EventPurchasePreview({
  eventId: initialEventId,
  eventSlug,
  isDemo = false,
  serviceFeeBps: initialFeeBps = 0,
  categories: initialCategories,
  transports: initialTransports,
}: EventPurchasePreviewProps) {
  const router = useRouter();
  const [liveEventId, setLiveEventId] = useState(initialEventId);
  const [categories, setCategories] = useState<TicketCategoryView[]>(initialCategories);
  const [transports, setTransports] = useState<TransportVehicleView[]>(initialTransports);
  const [serviceFeeBps, setServiceFeeBps] = useState(initialFeeBps);
  const [dbReady, setDbReady] = useState(true);

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedTransportId, setSelectedTransportId] = useState<string>("");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("");
  const [transportQty, setTransportQty] = useState<number>(0);

  // Dados do comprador (mobile-first)
  const [buyerName, setBuyerName] = useState("");
  const [buyerCpf, setBuyerCpf] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerCity, setBuyerCity] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch(`/api/events/${eventSlug}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !data.configured) return;
        setDbReady(true);
        setLiveEventId(data.event.id);
        setServiceFeeBps(data.serviceFeeBps ?? 0);
        setCategories(
          (data.categories ?? []).map((c: Record<string, unknown>) => ({
            id: String(c.id),
            name: String(c.name),
            description: String(c.description ?? ""),
            priceCents: Number(c.price_cents),
            priceLabel: formatCentsToBRL(Number(c.price_cents)),
            maxPerCpf: Number(c.max_per_cpf ?? 2),
            maxPerOrder: Number(c.max_per_order ?? 4),
            active: Boolean(c.active),
            salesWindowLabel: `Restam ${Number(c.available ?? 0)} vagas`,
          }))
        );
        setTransports(
          (data.transports ?? []).map((v: Record<string, unknown>) => ({
            id: String(v.id),
            type: v.type === "van" ? "van" : "bus",
            name: String(v.name),
            description: String(v.description ?? ""),
            priceCents: Number(v.price_cents),
            priceLabel: formatCentsToBRL(Number(v.price_cents)),
            departureLabel: v.departure_at ? String(v.departure_at) : "[PREENCHER SAÍDA]",
            returnLabel: v.return_at ? String(v.return_at) : "[PREENCHER RETORNO]",
            allowWithoutTicket: Boolean(v.allow_without_ticket),
            routes: ((v.routes as Array<Record<string, unknown>>) ?? []).map((r) => ({
              id: String(r.id),
              city: String(r.city),
              boardingPoint: String(r.boarding_point),
              departureTime: String(r.departure_time),
              notes: String(r.address_notes ?? ""),
            })),
          }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [eventSlug]);

  const selectedTransport = transports.find((t) => t.id === selectedTransportId);

  const updateCategoryQty = (cat: TicketCategoryView, delta: number) => {
    setQuantities((prev) => {
      const current = prev[cat.id] ?? 0;
      const next = Math.max(0, Math.min(cat.maxPerOrder, current + delta));
      return { ...prev, [cat.id]: next };
    });
  };

  const totalTickets = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  const handleSelectTransport = (vehicleId: string) => {
    if (selectedTransportId === vehicleId) {
      setSelectedTransportId("");
      setSelectedRouteId("");
      setTransportQty(0);
      return;
    }
    const vehicle = transports.find((t) => t.id === vehicleId);
    setSelectedTransportId(vehicleId);
    setSelectedRouteId(vehicle?.routes[0]?.id ?? "");
    setTransportQty((prev) => (prev > 0 ? prev : 1));
  };

  const hasAnySelection = totalTickets > 0 || transportQty > 0;
  const needsTicketForTransport =
    selectedTransport && !selectedTransport.allowWithoutTicket && transportQty > 0 && totalTickets === 0;

  // Prévia de valores (cálculo definitivo ocorre no servidor)
  const subtotalCents =
    categories.reduce((acc, cat) => acc + (cat.priceCents ?? 0) * (quantities[cat.id] ?? 0), 0) +
    (selectedTransport && transportQty > 0 ? (selectedTransport.priceCents ?? 0) * transportQty : 0);
  const feeCents = Math.round((subtotalCents * serviceFeeBps) / 10_000);
  const totalCents = subtotalCents + feeCents;
  const hasRealPrices =
    categories.some((c) => c.priceCents !== null) || selectedTransport?.priceCents !== null;

  async function handleCheckoutSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!hasAnySelection) {
      setErrorMsg("Selecione ao menos 1 ingresso ou vaga de transporte.");
      return;
    }
    if (needsTicketForTransport) {
      setErrorMsg("Esta opção de transporte exige ao menos 1 ingresso.");
      return;
    }

    setSubmitting(true);
    try {
      const ticketsPayload = Object.entries(quantities)
        .filter(([, qty]) => qty > 0)
        .map(([categoryId, quantity]) => ({ categoryId, quantity }));

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: liveEventId,
          buyerName,
          buyerCpf,
          buyerPhone,
          buyerEmail,
          buyerCity,
          tickets: ticketsPayload,
          transport:
            selectedTransport && transportQty > 0 && selectedRouteId
              ? {
                  vehicleId: selectedTransport.id,
                  routeId: selectedRouteId,
                  quantity: transportQty,
                }
              : null,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        orderNumber?: string;
        accessToken?: string;
      };

      if (!res.ok) {
        setErrorMsg(data.error ?? "Não foi possível concluir a reserva.");
        return;
      }

      router.push(`/pedido/${data.orderNumber}?token=${data.accessToken}`);
    } catch {
      setErrorMsg("Erro de rede ao reservar pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleCheckoutSubmit} className="space-y-8">
      {/* CATEGORIAS DE INGRESSO */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
          <Ticket className="w-4 h-4" aria-hidden="true" />
          1. ESCOLHA SEUS INGRESSOS
        </div>

        {categories.map((cat) => {
          const qty = quantities[cat.id] ?? 0;
          return (
            <div
              key={cat.id}
              className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl text-white">{cat.name}</h3>
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-[#3D0000] text-white px-2 py-0.5 border border-[#E10600]">
                    Máx. {cat.maxPerCpf}/CPF
                  </span>
                </div>
                <p className="text-sm text-neutral-400">{cat.description}</p>
                <p className="text-xs text-neutral-500">{cat.salesWindowLabel}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                <div className="text-left sm:text-right">
                  <span className="block text-[11px] uppercase tracking-wider text-neutral-500">
                    Valor unitário
                  </span>
                  <span className="font-display text-2xl text-[#E10600]">
                    {cat.priceCents !== null ? formatCentsToBRL(cat.priceCents) : cat.priceLabel}
                  </span>
                </div>

                <div className="flex items-center border-2 border-neutral-700 bg-black">
                  <button
                    type="button"
                    onClick={() => updateCategoryQty(cat, -1)}
                    disabled={qty === 0}
                    aria-label={`Remover 1 ingresso de ${cat.name}`}
                    className="w-10 h-10 flex items-center justify-center text-white hover:bg-neutral-900 disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-display text-xl" aria-live="polite">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCategoryQty(cat, 1)}
                    disabled={qty >= cat.maxPerOrder}
                    aria-label={`Adicionar 1 ingresso de ${cat.name}`}
                    className="w-10 h-10 flex items-center justify-center text-white hover:bg-[#E10600] disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* TRANSPORTE OFICIAL */}
      <div id="transporte-evento" className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
          <Bus className="w-4 h-4" aria-hidden="true" />
          2. TRANSPORTE OFICIAL (OPCIONAL)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {transports.map((vehicle) => {
            const isSelected = selectedTransportId === vehicle.id;
            return (
              <div
                key={vehicle.id}
                className={`border-2 p-5 transition-colors ${
                  isSelected
                    ? "border-[#E10600] bg-[#3D0000]/40"
                    : "border-neutral-800 bg-[#0A0A0A]"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#E10600]">
                      {vehicle.type === "bus" ? "ÔNIBUS" : "VAN"}
                    </span>
                    <h4 className="font-display text-2xl text-white">{vehicle.name}</h4>
                  </div>
                  <span className="font-display text-xl text-white">
                    {vehicle.priceCents !== null
                      ? formatCentsToBRL(vehicle.priceCents)
                      : vehicle.priceLabel}
                  </span>
                </div>

                <p className="text-xs text-neutral-300 mb-3">{vehicle.description}</p>
                <div className="text-xs text-neutral-400 space-y-1 mb-4">
                  <div>Saída: {vehicle.departureLabel}</div>
                  <div>Retorno: {vehicle.returnLabel}</div>
                  <div>
                    {vehicle.allowWithoutTicket
                      ? "Permite compra sem ingresso."
                      : "Requer ao menos 1 ingresso no pedido."}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectTransport(vehicle.id)}
                  className={`w-full py-2.5 font-display text-lg tracking-wider border-2 transition-colors ${
                    isSelected
                      ? "bg-[#E10600] border-[#E10600] text-white"
                      : "bg-black border-neutral-600 text-white hover:border-white"
                  }`}
                >
                  {isSelected ? "TRANSPORTE SELECIONADO" : "SELECIONAR TRANSPORTE"}
                </button>
              </div>
            );
          })}
        </div>

        {selectedTransport && (
          <div className="border-2 border-[#E10600] bg-black p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="route-select"
                  className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-2"
                >
                  Ponto de embarque ({selectedTransport.name})
                </label>
                <select
                  id="route-select"
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full bg-[#0A0A0A] border-2 border-neutral-700 text-white px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
                >
                  {selectedTransport.routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.city} — {route.boardingPoint} ({route.departureTime})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-2">
                  Vagas no transporte
                </span>
                <div className="inline-flex items-center border-2 border-neutral-700 bg-[#0A0A0A]">
                  <button
                    type="button"
                    onClick={() => setTransportQty((q) => Math.max(0, q - 1))}
                    aria-label="Remover 1 vaga de transporte"
                    className="w-10 h-10 flex items-center justify-center text-white hover:bg-neutral-900"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center font-display text-xl">{transportQty}</span>
                  <button
                    type="button"
                    onClick={() => setTransportQty((q) => Math.min(4, q + 1))}
                    aria-label="Adicionar 1 vaga de transporte"
                    className="w-10 h-10 flex items-center justify-center text-white hover:bg-[#E10600]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* DADOS DO COMPRADOR */}
      <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 sm:p-6 space-y-4">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
          3. SEUS DADOS (OBRIGATÓRIOS PARA EMISSÃO DO QR CODE)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="buyer-name" className="block text-xs uppercase text-neutral-400 mb-1">
              Nome completo
            </label>
            <input
              id="buyer-name"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Nome igual ao documento com foto"
              className="w-full bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="buyer-cpf" className="block text-xs uppercase text-neutral-400 mb-1">
              CPF
            </label>
            <input
              id="buyer-cpf"
              required
              inputMode="numeric"
              value={buyerCpf}
              onChange={(e) => setBuyerCpf(e.target.value)}
              placeholder="000.000.000-00"
              className="w-full bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="buyer-phone" className="block text-xs uppercase text-neutral-400 mb-1">
              Telefone / WhatsApp com DDD
            </label>
            <input
              id="buyer-phone"
              required
              inputMode="tel"
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="(15) 99999-9999"
              className="w-full bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="buyer-email" className="block text-xs uppercase text-neutral-400 mb-1">
              E-mail (para envio dos ingressos)
            </label>
            <input
              id="buyer-email"
              type="email"
              required
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              placeholder="voce@email.com"
              className="w-full bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="buyer-city" className="block text-xs uppercase text-neutral-400 mb-1">
              Cidade
            </label>
            <input
              id="buyer-city"
              required
              value={buyerCity}
              onChange={(e) => setBuyerCity(e.target.value)}
              placeholder="Ex.: Boituva, Tatuí, Capela do Alto"
              className="w-full bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm focus:border-[#E10600] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* RESUMO ANTES DE PAGAR */}
      <div className="border-2 border-white bg-[#0A0A0A] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
              RESUMO ANTES DE PAGAR
            </span>
            <p className="text-sm text-neutral-300 mt-1">
              {hasAnySelection
                ? `${totalTickets} ingresso(s) e ${transportQty} vaga(s) de transporte selecionados.`
                : "Selecione ao menos 1 ingresso ou transporte permitido para continuar."}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="block text-xs uppercase tracking-wider text-neutral-400">
              {hasRealPrices ? `Total estimado (taxa ${serviceFeeBps / 100}%)` : "Valor calculado no servidor"}
            </span>
            <span className="font-display text-3xl text-[#E10600]">
              {hasRealPrices ? formatCentsToBRL(totalCents) : "[PREENCHER NO ADMIN]"}
            </span>
          </div>
        </div>

        {needsTicketForTransport && (
          <div className="flex items-center gap-2 bg-[#3D0000] border border-[#E10600] px-4 py-3 text-xs font-semibold text-white">
            <AlertCircle className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
            Esta opção de van exige a compra de pelo menos 1 ingresso no mesmo pedido.
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="flex items-center gap-2 bg-[#3D0000] border border-[#E10600] px-4 py-3 text-xs font-semibold text-white">
            <AlertCircle className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
            {errorMsg}
          </div>
        )}

        {isDemo && (
          <div className="bg-[#3D0000] border border-[#E10600] px-4 py-3 text-xs text-neutral-100">
            <strong>EVENTO EXEMPLO:</strong> Você pode simular a seleção e conferir os totais abaixo (ex.: Ingresso + Ônibus = R$ 290,00; Ingresso + Van = R$ 300,00). Cobrança real PIX desabilitada nesta demonstração.
          </div>
        )}

        <button
          type="submit"
          disabled={isDemo || submitting || !hasAnySelection || Boolean(needsTicketForTransport)}
          className="w-full inline-flex items-center justify-center gap-2 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-2xl sm:text-3xl tracking-wider py-4 transition-colors disabled:opacity-40"
        >
          <Lock className="w-5 h-5" aria-hidden="true" />
          {isDemo
            ? "COBRANÇA DESABILITADA (EVENTO EXEMPLO)"
            : submitting
              ? "RESERVANDO VAGAS..."
              : dbReady
                ? "RESERVAR VAGAS E IR PARA O PIX"
                : "RESERVAR VAGAS (REQUER BANCO CONFIGURADO)"}
        </button>
      </div>
    </form>
  );
}
