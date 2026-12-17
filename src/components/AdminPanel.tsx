"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bus,
  Calendar,
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { formatCentsToBRL } from "@/lib/format";

type TabId = "dashboard" | "events" | "transport" | "orders" | "settings";

interface DashboardData {
  orders: { total: number; paid: number; pending: number; revenueCents: number };
  tickets: { sold: number; reserved: number; capacity: number; available: number };
  transport: {
    bus: { sold: number; reserved: number; capacity: number; available: number };
    van: { sold: number; reserved: number; capacity: number; available: number };
  };
  recentOrders: Array<{
    id: string;
    order_number: string;
    buyer_name: string;
    buyer_cpf_masked: string;
    buyer_city: string;
    total_cents: number;
    status: string;
    event_title: string;
  }>;
  dailySales: Array<{ day: string; revenueCents: number; ordersCount: number }>;
}

interface AdminCategory {
  id: string;
  name: string;
  price_cents: number;
  capacity: number;
  reserved_count: number;
  sold_count: number;
  max_per_cpf: number;
  active: boolean;
}

interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  edition_label: string;
  status: "draft" | "published" | "ended" | "cancelled";
  venue_name: string;
  full_address: string;
  featured: boolean;
  categories: AdminCategory[];
}

interface AdminRoute {
  id: string;
  city: string;
  boarding_point: string;
  departure_time: string;
  active: boolean;
}

interface AdminVehicle {
  id: string;
  event_id: string;
  event_title: string;
  type: "bus" | "van";
  name: string;
  price_cents: number;
  capacity: number;
  reserved_count: number;
  sold_count: number;
  allow_without_ticket: boolean;
  active: boolean;
  routes: AdminRoute[];
}

interface AdminOrder {
  id: string;
  order_number: string;
  event_title: string;
  buyer_name: string;
  buyer_cpf_masked: string;
  buyer_phone_masked: string;
  buyer_email: string;
  buyer_city: string;
  total_cents: number;
  status: string;
  created_at: string;
  items: Array<{
    id: string;
    item_type: string;
    quantity: number;
    category_name?: string;
    vehicle_name?: string;
    route_city?: string;
    boarding_point?: string;
  }>;
  latest_receipt?: {
    id: string;
    status: string;
    mime_type: string;
    review_reason: string | null;
  } | null;
}

export function AdminPanel({ staffName }: { staffName: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("dashboard");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [vehicles, setVehicles] = useState<AdminVehicle[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);

  // Order filters
  const [filterEventId, setFilterEventId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCity, setFilterCity] = useState("");

  // New Event form
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventSlug, setNewEventSlug] = useState("");
  const [newEventVenue, setNewEventVenue] = useState("");
  const [newEventAddress, setNewEventAddress] = useState("");

  // New Category form
  const [catEventId, setCatEventId] = useState("");
  const [catName, setCatName] = useState("");
  const [catPriceBRL, setCatPriceBRL] = useState("50.00");
  const [catCapacity, setCatCapacity] = useState("100");
  const [catMaxCpf, setCatMaxCpf] = useState("2");

  // New Vehicle form
  const [vehEventId, setVehEventId] = useState("");
  const [vehType, setVehType] = useState<"bus" | "van">("bus");
  const [vehName, setVehName] = useState("");
  const [vehPriceBRL, setVehPriceBRL] = useState("40.00");
  const [vehCapacity, setVehCapacity] = useState("44");
  const [vehAllowNoTicket, setVehAllowNoTicket] = useState(true);

  // New Route form
  const [routeVehicleId, setRouteVehicleId] = useState("");
  const [routeCity, setRouteCity] = useState("Boituva");
  const [routeBoarding, setRouteBoarding] = useState("");
  const [routeTime, setRouteTime] = useState("21:00");

  // Settings form
  const [brandName, setBrandName] = useState("SUBVERSO ROOF");
  const [instagramUrl, setInstagramUrl] = useState("https://www.instagram.com/subversoroof/");
  const [contactEmail, setContactEmail] = useState("");
  const [contactWhatsApp, setContactWhatsApp] = useState("");
  const [pixMinutes, setPixMinutes] = useState("15");
  const [receiptMinutes, setReceiptMinutes] = useState("15");
  const [feeBps, setFeeBps] = useState("0");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dashRes, evtRes, trRes, setRes] = await Promise.all([
        fetch("/api/admin/dashboard"),
        fetch("/api/admin/events"),
        fetch("/api/admin/transport"),
        fetch("/api/admin/settings"),
      ]);

      if (dashRes.status === 503) {
        const j = (await dashRes.json()) as { error?: string };
        setErrorMsg(j.error ?? "Banco de dados não configurado.");
        return;
      }

      if (dashRes.ok) setDashboard(await dashRes.json());
      if (evtRes.ok) {
        const j = (await evtRes.json()) as { events: AdminEvent[] };
        setEvents(j.events);
        if (j.events[0]) {
          setCatEventId((prev) => prev || j.events[0].id);
          setVehEventId((prev) => prev || j.events[0].id);
        }
      }
      if (trRes.ok) {
        const j = (await trRes.json()) as { vehicles: AdminVehicle[] };
        setVehicles(j.vehicles);
        if (j.vehicles[0]) setRouteVehicleId((prev) => prev || j.vehicles[0].id);
      }
      if (setRes.ok) {
        const j = (await setRes.json()) as { settings: Record<string, unknown> | null };
        if (j.settings) {
          setBrandName(String(j.settings.brand_name ?? "SUBVERSO ROOF"));
          setInstagramUrl(String(j.settings.instagram_url ?? ""));
          setContactEmail(String(j.settings.contact_email ?? ""));
          setContactWhatsApp(String(j.settings.contact_whatsapp ?? ""));
          setPixMinutes(String(j.settings.pix_expiration_minutes ?? 15));
          setReceiptMinutes(String(j.settings.receipt_hold_minutes ?? 15));
          setFeeBps(String(j.settings.service_fee_bps ?? 0));
        }
      }
    } catch {
      setErrorMsg("Erro ao carregar dados do painel.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterEventId) params.set("eventId", filterEventId);
    if (filterStatus) params.set("status", filterStatus);
    if (filterCity) params.set("city", filterCity);
    const res = await fetch(`/api/admin/orders?${params.toString()}`);
    if (res.ok) {
      const j = (await res.json()) as { orders: AdminOrder[] };
      setOrders(j.orders);
    }
  }, [filterEventId, filterStatus, filterCity]);

  useEffect(() => {
    void Promise.resolve().then(() => loadAll());
  }, [loadAll]);

  useEffect(() => {
    if (tab === "orders") {
      void Promise.resolve().then(() => loadOrders());
    }
  }, [tab, loadOrders]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch("/api/admin/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newEventTitle,
        slug: newEventSlug,
        venueName: newEventVenue,
        fullAddress: newEventAddress,
        status: "draft",
      }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao criar evento.");
    setNewEventTitle("");
    setNewEventSlug("");
    setNewEventVenue("");
    setNewEventAddress("");
    setStatusMsg("Evento criado como rascunho.");
    await loadAll();
  }

  async function handleEventStatus(id: string, status: AdminEvent["status"]) {
    const res = await fetch(`/api/admin/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setStatusMsg("Status do evento atualizado.");
      await loadAll();
    }
  }

  async function handleDeleteEvent(id: string) {
    const res = await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
    if (res.ok) {
      setStatusMsg("Evento removido ou arquivado.");
      await loadAll();
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const priceCents = Math.round(Number(catPriceBRL.replace(",", ".")) * 100);
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: catEventId,
        name: catName,
        priceCents,
        capacity: Number(catCapacity),
        maxPerCpf: Number(catMaxCpf),
      }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao criar categoria.");
    setCatName("");
    setStatusMsg("Categoria de ingresso adicionada.");
    await loadAll();
  }

  async function handleCreateVehicle(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const priceCents = Math.round(Number(vehPriceBRL.replace(",", ".")) * 100);
    const res = await fetch("/api/admin/transport", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: vehEventId,
        type: vehType,
        name: vehName,
        priceCents,
        capacity: Number(vehCapacity),
        allowWithoutTicket: vehAllowNoTicket,
      }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao criar veículo.");
    setVehName("");
    setStatusMsg("Veículo de transporte cadastrado.");
    await loadAll();
  }

  async function handleCreateRoute(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: routeVehicleId,
        city: routeCity,
        boardingPoint: routeBoarding,
        departureTime: routeTime,
      }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao cadastrar rota.");
    setRouteBoarding("");
    setStatusMsg("Ponto de embarque adicionado.");
    await loadAll();
  }

  async function handleReviewOrder(orderId: string, action: "approve" | "reject") {
    let reason: string | undefined;
    if (action === "reject") {
      const promptReason = window.prompt("Informe o motivo da rejeição:");
      if (!promptReason || promptReason.trim().length < 3) return;
      reason = promptReason.trim();
    }
    setErrorMsg(null);
    const res = await fetch(`/api/admin/orders/${orderId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao revisar pedido.");
    setStatusMsg(action === "approve" ? "Pedido aprovado e ingressos emitidos." : "Pedido rejeitado e vagas devolvidas.");
    await loadOrders();
    await loadAll();
  }

  async function handleViewReceipt(receiptId: string) {
    const res = await fetch(`/api/admin/receipts/${receiptId}`);
    const j = (await res.json()) as { signedUrl?: string; error?: string };
    if (!res.ok || !j.signedUrl) {
      setErrorMsg(j.error ?? "Não foi possível abrir comprovante.");
      return;
    }
    window.open(j.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandName,
        instagramUrl,
        contactEmail,
        contactWhatsApp,
        pixExpirationMinutes: Number(pixMinutes),
        receiptHoldMinutes: Number(receiptMinutes),
        serviceFeeBps: Number(feeBps),
      }),
    });
    const j = (await res.json()) as { error?: string };
    if (!res.ok) return setErrorMsg(j.error ?? "Erro ao salvar configurações.");
    setStatusMsg("Configurações atualizadas com sucesso.");
  }

  const maxDayRev = Math.max(1, ...(dashboard?.dailySales.map((d) => d.revenueCents) ?? [1]));

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* TOP BAR */}
      <header className="border-b-2 border-[#E10600] bg-[#0A0A0A] px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
              PAINEL ADMIN • {staffName}
            </span>
            <h1 className="font-display text-3xl text-white leading-none">
              SUBVERSO ROOF GESTÃO
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 border border-neutral-700 px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-white"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Atualizar
            </button>
            <Link
              href="/portaria"
              className="border border-neutral-700 px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-[#E10600]"
            >
              Portaria
            </Link>
            <Link
              href="/"
              className="border border-neutral-700 px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-white"
            >
              Ver Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-[#E10600] px-3 py-2 text-xs font-bold uppercase tracking-wider hover:bg-white hover:text-black transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>

        {/* TABS */}
        <nav className="max-w-7xl mx-auto mt-4 flex flex-wrap gap-2" aria-label="Seções do painel">
          {[
            { id: "dashboard", label: "Dashboard", icon: BarChart3 },
            { id: "events", label: "Eventos & Lotes", icon: Calendar },
            { id: "transport", label: "Transporte & Rotas", icon: Bus },
            { id: "orders", label: "Pedidos & Relatórios", icon: ShoppingBag },
            { id: "settings", label: "Configurações", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as TabId)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider border-2 transition-colors ${
                  active
                    ? "bg-[#E10600] border-[#E10600] text-white"
                    : "bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600"
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {errorMsg && (
          <div className="bg-[#3D0000] border-2 border-[#E10600] p-4 text-sm text-white">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="bg-neutral-900 border-2 border-white p-4 text-sm text-white">
            {statusMsg}
          </div>
        )}

        {/* TAB: DASHBOARD */}
        {tab === "dashboard" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Faturamento Confirmado
                </span>
                <div className="font-display text-4xl text-[#E10600] mt-2">
                  {formatCentsToBRL(dashboard?.orders.revenueCents ?? 0)}
                </div>
                <div className="text-xs text-neutral-400 mt-2">
                  {dashboard?.orders.paid ?? 0} pagos / {dashboard?.orders.pending ?? 0} pendentes
                </div>
              </div>

              <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Ingressos
                </span>
                <div className="font-display text-4xl text-white mt-2">
                  {dashboard?.tickets.sold ?? 0} / {dashboard?.tickets.capacity ?? 0}
                </div>
                <div className="text-xs text-neutral-400 mt-2">
                  {dashboard?.tickets.available ?? 0} disponíveis ({dashboard?.tickets.reserved ?? 0} reservados)
                </div>
              </div>

              <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Vagas Ônibus
                </span>
                <div className="font-display text-4xl text-white mt-2">
                  {dashboard?.transport.bus.sold ?? 0} / {dashboard?.transport.bus.capacity ?? 0}
                </div>
                <div className="text-xs text-neutral-400 mt-2">
                  {dashboard?.transport.bus.available ?? 0} disponíveis
                </div>
              </div>

              <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Vagas Van
                </span>
                <div className="font-display text-4xl text-white mt-2">
                  {dashboard?.transport.van.sold ?? 0} / {dashboard?.transport.van.capacity ?? 0}
                </div>
                <div className="text-xs text-neutral-400 mt-2">
                  {dashboard?.transport.van.available ?? 0} disponíveis
                </div>
              </div>
            </div>

            {/* Gráfico de vendas por dia */}
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-6">
              <h2 className="font-display text-2xl text-white mb-4">
                VENDAS CONFIRMADAS (ÚLTIMOS 14 DIAS)
              </h2>
              {dashboard?.dailySales.length ? (
                <div className="flex items-end gap-2 h-40 pt-4">
                  {dashboard.dailySales.map((d) => {
                    const pct = Math.max(8, Math.round((d.revenueCents / maxDayRev) * 100));
                    return (
                      <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full bg-[#E10600] min-w-[12px]"
                          style={{ height: `${pct}%` }}
                          title={`${d.day}: ${formatCentsToBRL(d.revenueCents)} (${d.ordersCount} pedidos)`}
                        />
                        <span className="text-[10px] text-neutral-400">{d.day}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-neutral-500">Nenhuma venda confirmada registrada ainda.</p>
              )}
            </div>

            {/* Últimos pedidos */}
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 overflow-x-auto">
              <h2 className="font-display text-2xl text-white mb-4">ÚLTIMOS PEDIDOS</h2>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-800 text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="py-2 pr-4">Pedido</th>
                    <th className="py-2 pr-4">Comprador</th>
                    <th className="py-2 pr-4">Cidade</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard?.recentOrders.map((o) => (
                    <tr key={o.id} className="border-b border-neutral-900">
                      <td className="py-2.5 pr-4 font-mono text-xs">{o.order_number}</td>
                      <td className="py-2.5 pr-4">{o.buyer_name} ({o.buyer_cpf_masked})</td>
                      <td className="py-2.5 pr-4">{o.buyer_city}</td>
                      <td className="py-2.5 pr-4">{formatCentsToBRL(o.total_cents)}</td>
                      <td className="py-2.5 uppercase text-xs font-bold">{o.status}</td>
                    </tr>
                  ))}
                  {!dashboard?.recentOrders.length && (
                    <tr>
                      <td colSpan={5} className="py-4 text-neutral-500">
                        Nenhum pedido encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: EVENTS & CATEGORIES */}
        {tab === "events" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <form onSubmit={handleCreateEvent} className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 space-y-4">
                <h2 className="font-display text-2xl text-[#E10600] flex items-center gap-2">
                  <Plus className="w-5 h-5" aria-hidden="true" />
                  NOVO EVENTO
                </h2>
                <input
                  required
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="Título do evento"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={newEventSlug}
                  onChange={(e) => setNewEventSlug(e.target.value)}
                  placeholder="slug-do-evento (ex: subverso-roof-vol-2)"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={newEventVenue}
                  onChange={(e) => setNewEventVenue(e.target.value)}
                  placeholder="Nome do local"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={newEventAddress}
                  onChange={(e) => setNewEventAddress(e.target.value)}
                  placeholder="Endereço completo"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-xl px-5 py-2.5 transition-colors"
                >
                  CRIAR EVENTO
                </button>
              </form>

              <form onSubmit={handleCreateCategory} className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 space-y-4">
                <h2 className="font-display text-2xl text-white">ADICIONAR LOTE / CATEGORIA</h2>
                <select
                  value={catEventId}
                  onChange={(e) => setCatEventId(e.target.value)}
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Nome (ex: Pista - 1º Lote)"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    required
                    value={catPriceBRL}
                    onChange={(e) => setCatPriceBRL(e.target.value)}
                    placeholder="Preço R$"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={catCapacity}
                    onChange={(e) => setCatCapacity(e.target.value)}
                    placeholder="Capacidade"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={catMaxCpf}
                    onChange={(e) => setCatMaxCpf(e.target.value)}
                    placeholder="Máx/CPF"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-white text-black hover:bg-[#E10600] hover:text-white font-display text-xl px-5 py-2.5 transition-colors"
                >
                  SALVAR CATEGORIA
                </button>
              </form>
            </div>

            <div className="space-y-4">
              {events.map((ev) => (
                <div key={ev.id} className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-[#E10600] font-bold">
                        /{ev.slug}
                      </span>
                      <h3 className="font-display text-2xl text-white">{ev.title}</h3>
                      <p className="text-xs text-neutral-400">{ev.venue_name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={ev.status}
                        onChange={(e) =>
                          handleEventStatus(ev.id, e.target.value as AdminEvent["status"])
                        }
                        className="bg-black border border-neutral-700 text-xs px-2 py-1"
                      >
                        <option value="draft">Rascunho</option>
                        <option value="published">Publicado</option>
                        <option value="ended">Encerrado</option>
                        <option value="cancelled">Cancelado</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        aria-label={`Excluir ou arquivar ${ev.title}`}
                        className="p-1.5 border border-neutral-700 hover:border-[#E10600] text-neutral-400 hover:text-[#E10600]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-neutral-800 pt-3 space-y-2">
                    {ev.categories.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs bg-black p-2.5 border border-neutral-800">
                        <span>{c.name}</span>
                        <span className="text-neutral-300">
                          {formatCentsToBRL(c.price_cents)} • {c.sold_count}/{c.capacity} vendidos ({c.reserved_count} res.)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: TRANSPORT & ROUTES */}
        {tab === "transport" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <form onSubmit={handleCreateVehicle} className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 space-y-4">
                <h2 className="font-display text-2xl text-[#E10600]">CADASTRAR ÔNIBUS / VAN</h2>
                <select
                  value={vehEventId}
                  onChange={(e) => setVehEventId(e.target.value)}
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={vehType}
                    onChange={(e) => setVehType(e.target.value as "bus" | "van")}
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  >
                    <option value="bus">Ônibus</option>
                    <option value="van">Van</option>
                  </select>
                  <input
                    required
                    value={vehName}
                    onChange={(e) => setVehName(e.target.value)}
                    placeholder="Nome (ex: Ônibus 01)"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={vehPriceBRL}
                    onChange={(e) => setVehPriceBRL(e.target.value)}
                    placeholder="Preço R$"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={vehCapacity}
                    onChange={(e) => setVehCapacity(e.target.value)}
                    placeholder="Capacidade"
                    className="bg-black border border-neutral-700 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-neutral-300">
                  <input
                    type="checkbox"
                    checked={vehAllowNoTicket}
                    onChange={(e) => setVehAllowNoTicket(e.target.checked)}
                  />
                  Permitir venda sem ingresso
                </label>
                <button
                  type="submit"
                  className="bg-[#E10600] text-white font-display text-xl px-5 py-2.5"
                >
                  SALVAR VEÍCULO
                </button>
              </form>

              <form onSubmit={handleCreateRoute} className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 space-y-4">
                <h2 className="font-display text-2xl text-white">ADICIONAR ROTA / EMBARQUE</h2>
                <select
                  value={routeVehicleId}
                  onChange={(e) => setRouteVehicleId(e.target.value)}
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.event_title})</option>
                  ))}
                </select>
                <input
                  required
                  value={routeCity}
                  onChange={(e) => setRouteCity(e.target.value)}
                  placeholder="Cidade (ex: Boituva, Tatuí, Capela do Alto)"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={routeBoarding}
                  onChange={(e) => setRouteBoarding(e.target.value)}
                  placeholder="Ponto de embarque"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={routeTime}
                  onChange={(e) => setRouteTime(e.target.value)}
                  placeholder="Horário de saída"
                  className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="bg-white text-black font-display text-xl px-5 py-2.5"
                >
                  ADICIONAR ROTA
                </button>
              </form>
            </div>

            <div className="space-y-4">
              {vehicles.map((v) => (
                <div key={v.id} className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#E10600]">
                        {v.type === "bus" ? "ÔNIBUS" : "VAN"} • {v.event_title}
                      </span>
                      <h3 className="font-display text-2xl">{v.name}</h3>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-bold">{formatCentsToBRL(v.price_cents)}</div>
                      <div className="text-neutral-400">
                        {v.sold_count}/{v.capacity} ({v.reserved_count} res.)
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5 border-t border-neutral-800 pt-3">
                    {v.routes.map((r) => (
                      <div key={r.id} className="text-xs bg-black border border-neutral-800 p-2 flex justify-between">
                        <span><strong>{r.city}</strong> — {r.boarding_point}</span>
                        <span className="text-neutral-400">{r.departure_time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: ORDERS & REPORTS */}
        {tab === "orders" && (
          <div className="space-y-6">
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-3">
                <select
                  value={filterEventId}
                  onChange={(e) => setFilterEventId(e.target.value)}
                  className="bg-black border border-neutral-700 px-3 py-2 text-xs"
                >
                  <option value="">Todos os eventos</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-black border border-neutral-700 px-3 py-2 text-xs"
                >
                  <option value="">Todos os status</option>
                  <option value="pending">Pendente</option>
                  <option value="awaiting_review">Aguardando Revisão</option>
                  <option value="paid">Pago</option>
                  <option value="expired">Expirado</option>
                  <option value="refund_review">Revisão/Estorno</option>
                  <option value="rejected">Rejeitado</option>
                </select>
                <input
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  placeholder="Filtrar cidade..."
                  className="bg-black border border-neutral-700 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={loadOrders}
                  className="bg-[#E10600] px-4 py-2 text-xs font-bold uppercase"
                >
                  Filtrar
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { type: "buyers", label: "CSV Compradores" },
                  { type: "passengers", label: "CSV Passageiros" },
                  { type: "tickets", label: "CSV Ingressos" },
                  { type: "events", label: "CSV Resumo" },
                ].map((exp) => (
                  <a
                    key={exp.type}
                    href={`/api/admin/reports/export?type=${exp.type}${filterEventId ? `&eventId=${filterEventId}` : ""}`}
                    className="inline-flex items-center gap-1.5 border border-neutral-700 hover:border-white px-3 py-2 text-xs font-bold uppercase"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E10600]" aria-hidden="true" />
                    {exp.label}
                  </a>
                ))}
              </div>
            </div>

            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-neutral-800 text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="py-2 pr-4">Pedido</th>
                    <th className="py-2 pr-4">Comprador</th>
                    <th className="py-2 pr-4">Contato</th>
                    <th className="py-2 pr-4">Cidade</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Ações / Comprovante</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-b border-neutral-900">
                      <td className="py-3 pr-4 font-mono text-xs">{o.order_number}</td>
                      <td className="py-3 pr-4">{o.buyer_name} ({o.buyer_cpf_masked})</td>
                      <td className="py-3 pr-4">{o.buyer_phone_masked}</td>
                      <td className="py-3 pr-4">{o.buyer_city}</td>
                      <td className="py-3 pr-4">{formatCentsToBRL(o.total_cents)}</td>
                      <td className="py-3 pr-4 uppercase font-bold text-xs">{o.status}</td>
                      <td className="py-3 flex flex-wrap gap-2">
                        {o.latest_receipt && (
                          <button
                            type="button"
                            onClick={() => handleViewReceipt(o.latest_receipt!.id)}
                            className="border border-neutral-600 px-2 py-1 text-[11px] uppercase hover:border-white"
                          >
                            Comprovante
                          </button>
                        )}
                        {(o.status === "pending" || o.status === "awaiting_review") && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReviewOrder(o.id, "approve")}
                              className="bg-emerald-700 hover:bg-emerald-600 px-2 py-1 text-[11px] font-bold uppercase"
                            >
                              Aprovar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewOrder(o.id, "reject")}
                              className="bg-[#E10600] hover:bg-red-700 px-2 py-1 text-[11px] font-bold uppercase"
                            >
                              Rejeitar
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!orders.length && (
                    <tr>
                      <td colSpan={7} className="py-4 text-neutral-500">
                        Nenhum pedido encontrado com os filtros atuais.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: SETTINGS */}
        {tab === "settings" && (
          <form onSubmit={handleSaveSettings} className="border-2 border-neutral-800 bg-[#0A0A0A] p-6 max-w-2xl space-y-4">
            <h2 className="font-display text-2xl text-[#E10600]">CONFIGURAÇÕES GERAIS</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">Nome da marca</label>
                <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">Instagram URL</label>
                <input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">E-mail de contato</label>
                <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">WhatsApp</label>
                <input value={contactWhatsApp} onChange={(e) => setContactWhatsApp(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">Expiração PIX (min)</label>
                <input type="number" value={pixMinutes} onChange={(e) => setPixMinutes(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">Retenção comprovante (min)</label>
                <input type="number" value={receiptMinutes} onChange={(e) => setReceiptMinutes(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs uppercase text-neutral-400 mb-1">Taxa de serviço (bps: 500 = 5%)</label>
                <input type="number" value={feeBps} onChange={(e) => setFeeBps(e.target.value)} className="w-full bg-black border border-neutral-700 px-3 py-2 text-sm" />
              </div>
            </div>
            <button type="submit" className="bg-[#E10600] text-white font-display text-xl px-6 py-2.5">
              SALVAR CONFIGURAÇÕES
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
