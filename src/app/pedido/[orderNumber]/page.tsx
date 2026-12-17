import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { OrderPaymentClient } from "@/components/OrderPaymentClient";
import { getFeaturedEvent } from "@/lib/site-data";
import { isDatabaseConfigured } from "@/lib/db";
import { getOrderByNumberAndToken } from "@/lib/orders-service";
import { formatCentsToBRL, formatDateTimeSP } from "@/lib/format";

async function OrderDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { orderNumber } = await params;
  const { token } = await searchParams;

  if (!token || !isDatabaseConfigured()) {
    notFound();
  }

  const order = await getOrderByNumberAndToken(orderNumber, token);
  if (!order) {
    notFound();
  }

  const items = (order.items ?? []) as Array<{
    id: string;
    item_type: "ticket" | "transport";
    quantity: number;
    unit_price_cents: number;
    total_cents: number;
    category_name?: string;
    vehicle_name?: string;
    route_city?: string;
    boarding_point?: string;
    departure_time?: string;
  }>;

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <Link
        href={`/eventos/${order.event_slug}`}
        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-neutral-400 hover:text-[#E10600] mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Voltar ao evento
      </Link>

      <div className="border-2 border-[#E10600] bg-[#0A0A0A] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
              RESERVA REGISTRADA
            </span>
            <h1 className="font-display text-4xl text-white mt-1">
              PEDIDO {order.order_number}
            </h1>
          </div>
          <span className="bg-[#3D0000] border border-[#E10600] px-3 py-1 text-xs font-bold uppercase tracking-wider">
            Status: {order.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="block text-xs text-neutral-400 uppercase">Evento</span>
            <span className="font-semibold text-white">{order.event_title}</span>
          </div>
          <div>
            <span className="block text-xs text-neutral-400 uppercase">Comprador</span>
            <span className="font-semibold text-white">
              {order.buyer_name} ({order.buyer_cpf_masked})
            </span>
          </div>
          <div>
            <span className="block text-xs text-neutral-400 uppercase">Contato</span>
            <span className="text-neutral-200">
              {order.buyer_phone_masked} • {order.buyer_email}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-xs text-neutral-400 uppercase">
                Validade da reserva (SP)
              </span>
              <span className="font-semibold text-white">
                {formatDateTimeSP(order.expires_at)}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-800 pt-4 space-y-2">
          <h2 className="font-display text-xl text-white">ITENS DO PEDIDO</h2>
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-black border border-neutral-800 p-3 text-sm"
            >
              <div>
                <div className="font-semibold text-white">
                  {item.quantity}x{" "}
                  {item.item_type === "ticket" ? item.category_name : item.vehicle_name}
                </div>
                {item.item_type === "transport" && item.route_city && (
                  <div className="text-xs text-neutral-400">
                    Embarque: {item.route_city} — {item.boarding_point} ({item.departure_time})
                  </div>
                )}
              </div>
              <div className="font-display text-xl text-white">
                {formatCentsToBRL(item.total_cents)}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-neutral-800 pt-4 space-y-1 text-sm">
          <div className="flex justify-between text-neutral-400">
            <span>Subtotal</span>
            <span>{formatCentsToBRL(order.subtotal_cents)}</span>
          </div>
          <div className="flex justify-between text-neutral-400">
            <span>Taxas</span>
            <span>{formatCentsToBRL(order.fee_cents)}</span>
          </div>
          <div className="flex justify-between font-display text-3xl text-[#E10600] pt-2">
            <span>TOTAL</span>
            <span>{formatCentsToBRL(order.total_cents)}</span>
          </div>
        </div>

        <OrderPaymentClient
          orderNumber={order.order_number}
          token={token}
          initialStatus={order.status}
          initialExpiresAt={new Date(order.expires_at).toISOString()}
        />
      </div>
    </main>
  );
}

export default function OrderPage(props: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const featured = getFeaturedEvent();
  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <Header featuredEventSlug={featured.slug} />
      <Suspense fallback={<div className="flex-1 bg-black" />}>
        <OrderDetailContent {...props} />
      </Suspense>
      <Footer />
    </div>
  );
}
