import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Music2,
  ShieldAlert,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { EventPurchasePreview } from "@/components/EventPurchasePreview";
import { getPublishedCatalog, getPublishedEventBySlug } from "@/lib/catalog";

async function EventDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [event, catalog] = await Promise.all([
    getPublishedEventBySlug(slug),
    getPublishedCatalog(),
  ]);

  if (!event) {
    notFound();
  }

  const featuredSlug =
    catalog.events.find((e) => e.featured)?.slug ?? event.slug;

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <Header featuredEventSlug={featuredSlug} />

      <main className="flex-1">
        {/* HERO DO EVENTO COM BANNER */}
        <section className="relative border-b-4 border-[#E10600] py-10 sm:py-16 px-4 sm:px-6 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.bannerUrl}
              alt=""
              className="w-full h-full object-cover grayscale contrast-125 brightness-50"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-[#3D0000]/75" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto">
            <Link
              href="/#eventos"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-neutral-300 hover:text-white mb-6"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Todos os eventos
            </Link>

            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="bg-[#E10600] text-white font-display text-sm tracking-widest px-3 py-1">
                {event.editionLabel}
              </span>
              {event.isDemo && (
                <span className="bg-black/90 text-neutral-200 border border-neutral-500 text-xs font-bold uppercase tracking-widest px-3 py-1">
                  EVENTO EXEMPLO
                </span>
              )}
              <span className="bg-black text-white border border-white text-xs font-bold uppercase tracking-widest px-3 py-1">
                {event.ageRating}
              </span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl tracking-tight text-white leading-[0.92]">
              {event.title}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-neutral-200 max-w-3xl">
              {event.description}
            </p>

            {event.highlights.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {event.highlights.map((hl) => (
                  <span
                    key={hl}
                    className="inline-flex items-center gap-1.5 bg-black/80 border border-neutral-700 px-3 py-1 text-xs font-semibold text-neutral-200"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E10600]" aria-hidden="true" />
                    {hl}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-black/90 border-2 border-neutral-800 p-5">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Data
                  </span>
                  <span className="font-semibold text-white">{event.dateLabel}</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Início e término
                  </span>
                  <span className="font-semibold text-white">
                    {event.startTimeLabel} até {event.endTimeLabel}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Local e endereço
                  </span>
                  <span className="font-semibold text-white block">{event.venueName}</span>
                  <span className="text-xs text-neutral-400">{event.fullAddress}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LINE-UP EM CARDS */}
        {event.djs.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E10600] mb-4">
              <Music2 className="w-4 h-4" aria-hidden="true" />
              LINE-UP COMPLETO
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {event.djs.map((artist) => (
                <div
                  key={artist.name}
                  className="border-2 border-neutral-800 bg-[#0A0A0A] overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-square border-b-2 border-[#E10600]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={artist.photoUrl}
                      alt={artist.name}
                      className="w-full h-full object-cover grayscale contrast-125"
                    />
                    <div className="absolute inset-0 bg-[#E10600]/25 mix-blend-multiply" />
                    <span className="absolute top-2 right-2 bg-black/90 border border-[#E10600] px-2 py-0.5 font-display text-sm text-white">
                      {artist.time}
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="font-display text-xl text-white leading-none">{artist.name}</h3>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#E10600] mt-1.5">
                      {artist.style}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* COMPRA + INFORMAÇÕES */}
        <section id="comprar" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2">
            <h2 className="font-display text-4xl sm:text-5xl text-white mb-6">
              INGRESSOS E TRANSPORTE
            </h2>
            <EventPurchasePreview
              eventId={event.id}
              eventSlug={event.slug}
              isDemo={event.isDemo}
              serviceFeeBps={catalog.settings.serviceFeeBps}
              categories={event.categories.map((c) => ({
                id: c.id,
                name: c.name,
                description: c.description,
                priceCents: c.priceCents,
                priceLabel: c.priceLabel,
                maxPerCpf: c.maxPerCpf,
                maxPerOrder: c.maxPerOrder,
                active: c.active,
                salesWindowLabel: `Restam ${c.available} de ${c.capacity} vagas`,
              }))}
              transports={event.transports.map((t) => ({
                id: t.id,
                type: t.type,
                name: t.name,
                description: t.description,
                priceCents: t.priceCents,
                priceLabel: t.priceLabel,
                departureLabel: t.departureLabel,
                returnLabel: t.returnLabel,
                allowWithoutTicket: t.allowWithoutTicket,
                routes: t.routes,
              }))}
            />
          </div>

          <aside className="space-y-8">
            {/* REGRAS */}
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E10600] mb-4">
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                REGRAS E CLASSIFICAÇÃO
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Classificação: {event.ageRating}
              </p>
              <ul className="space-y-2 text-sm text-neutral-300 list-disc pl-5">
                {event.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            {/* GALERIA DO EVENTO */}
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-6">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600] mb-4">
                GALERIA DO EVENTO
              </div>
              <div className="grid grid-cols-2 gap-3">
                {event.galleryUrls.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="relative aspect-[4/5] border border-neutral-800 overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgUrl}
                      alt={`${event.title} - foto ${idx + 1}`}
                      className="w-full h-full object-cover grayscale contrast-125"
                    />
                    <div className="absolute inset-0 bg-[#E10600]/20 mix-blend-multiply" />
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default function EventDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <EventDetailContent {...props} />
    </Suspense>
  );
}
