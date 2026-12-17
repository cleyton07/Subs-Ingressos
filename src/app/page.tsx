import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Music2,
  Ticket,
  Users,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { InstagramIcon } from "@/components/InstagramIcon";
import { getPublishedCatalog } from "@/lib/catalog";
import { SITE_CONFIG } from "@/lib/site-data";

async function HomeContent() {
  const { settings, events } = await getPublishedCatalog();
  const featured = events.find((e) => e.featured) ?? events[0] ?? null;
  const featuredSlug = featured?.slug ?? "subverso-roof-baile-no-topo";

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <Header featuredEventSlug={featuredSlug} />

      <main className="flex-1">
        {/* HERO TELA CHEIA */}
        <section className="relative min-h-[86svh] flex flex-col justify-between border-b-4 border-[#E10600] overflow-hidden">
          {/* Foto hero tratada em preto e vermelho */}
          <div aria-hidden="true" className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={featured?.bannerUrl ?? "/demo/hero-rooftop.jpg"}
              alt=""
              className="w-full h-full object-cover grayscale contrast-125 brightness-75"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-[#3D0000]/65 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-transparent" />
          </div>

          <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-10 flex-1 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <span className="inline-flex items-center gap-2 bg-[#3D0000] border border-[#E10600] px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-white">
                {SITE_CONFIG.heroTagline}
              </span>
              {featured?.isDemo && (
                <span className="inline-flex items-center gap-1.5 bg-black/90 border border-neutral-500 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-200">
                  EVENTO EXEMPLO
                </span>
              )}
            </div>

            <h1 className="font-display text-[clamp(4rem,16vw,11.5rem)] leading-[0.86] tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
              SUBVERSO
              <span className="block text-[#E10600]">ROOF</span>
            </h1>

            <p className="mt-6 max-w-xl text-base sm:text-lg text-neutral-200 leading-relaxed">
              {featured?.subtitle ??
                "Ingressos oficiais com QR Code único, transporte de ida e volta e validação direta na portaria."}
            </p>

            {featured?.highlights && featured.highlights.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {featured.highlights.map((hl) => (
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

            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <Link
                href={`/eventos/${featuredSlug}#comprar`}
                className="inline-flex items-center justify-center gap-3 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-2xl sm:text-3xl tracking-wider px-8 py-4 border-2 border-[#E10600] hover:border-white transition-colors"
              >
                <Ticket className="w-6 h-6" aria-hidden="true" />
                COMPRAR INGRESSOS
              </Link>
              <Link
                href="#transporte"
                className="inline-flex items-center justify-center gap-3 bg-black/85 hover:bg-[#3D0000] text-white font-display text-2xl sm:text-3xl tracking-wider px-8 py-4 border-2 border-white transition-colors"
              >
                <Bus className="w-6 h-6 text-[#E10600]" aria-hidden="true" />
                TRANSPORTE OFICIAL
              </Link>
            </div>
          </div>

          {/* FAIXA VERMELHA DO PRÓXIMO EVENTO */}
          {featured && (
            <div className="relative z-10 bg-[#E10600] text-white border-t-4 border-black">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
                  <span className="inline-block self-start bg-black text-white font-display text-sm sm:text-base tracking-widest px-3 py-1">
                    {featured.editionLabel}
                  </span>
                  <div className="font-display text-2xl sm:text-3xl tracking-wide leading-tight">
                    {featured.title}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                    {featured.dateLabel} • {featured.startTimeLabel} às {featured.endTimeLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    {featured.venueName}
                  </span>
                  <Link
                    href={`/eventos/${featured.slug}#comprar`}
                    className="inline-flex items-center gap-2 bg-black hover:bg-white text-white hover:text-black font-display text-lg tracking-wider px-5 py-2.5 transition-colors"
                  >
                    COMPRAR INGRESSOS
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* PRÓXIMOS EVENTOS — CARDS ESTILO INGRESSO COM PICOTE */}
        <section id="eventos" className="py-16 sm:py-24 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 border-b-2 border-neutral-800 pb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
                AGENDA OFICIAL
              </span>
              <h2 className="font-display text-5xl sm:text-7xl tracking-tight text-white mt-1">
                PRÓXIMOS EVENTOS
              </h2>
            </div>
            <p className="text-sm text-neutral-400 max-w-sm">
              Escolha a edição para ver line-up completo, lotes disponíveis, regras e opções de transporte.
            </p>
          </div>

          {events.length === 0 ? (
            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-8 text-center text-sm text-neutral-400">
              Nenhum evento publicado no momento. Publique ou edite eventos pelo painel{" "}
              <Link href="/admin" className="text-[#E10600] underline">
                /admin
              </Link>
              .
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {events.map((event) => (
                <article key={event.id} className="ticket-card flex flex-col">
                  {/* Flyer em preto e vermelho */}
                  <div className="relative h-64 sm:h-72 border-b-2 border-neutral-800 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.flyerUrl}
                      alt={`Flyer ${event.title}`}
                      className="w-full h-full object-cover grayscale contrast-125 brightness-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-[#E10600]/35" />

                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-[#E10600] text-white font-display text-sm tracking-widest px-3 py-1">
                          {event.editionLabel}
                        </span>
                        {event.isDemo && (
                          <span className="bg-black/90 text-neutral-200 border border-neutral-500 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1">
                            EVENTO EXEMPLO
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold uppercase tracking-widest text-white border border-neutral-500 bg-black/80 px-2.5 py-1">
                        {event.ageRating}
                      </span>
                    </div>

                    <div className="absolute bottom-4 left-4 right-4">
                      <h3 className="font-display text-3xl sm:text-4xl text-white leading-none">
                        {event.title}
                      </h3>
                    </div>
                  </div>

                  {/* Informações do evento */}
                  <div className="p-6 sm:p-8 space-y-5 flex-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="flex items-start gap-2.5">
                        <Calendar className="w-4 h-4 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                            Data
                          </span>
                          <span className="font-semibold text-white">{event.dateLabel}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <Clock className="w-4 h-4 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                            Horário
                          </span>
                          <span className="font-semibold text-white">
                            {event.startTimeLabel} às {event.endTimeLabel}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 sm:col-span-2">
                        <MapPin className="w-4 h-4 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                            Local
                          </span>
                          <span className="font-semibold text-white">{event.fullAddress}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E10600] mb-2">
                        <Music2 className="w-4 h-4" aria-hidden="true" />
                        Line-up
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {event.djs.map((dj) => (
                          <span
                            key={dj.name}
                            className="text-xs font-semibold bg-neutral-900 border border-neutral-700 px-2.5 py-1 text-neutral-200"
                          >
                            {dj.name} • {dj.time}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Picote do ingresso */}
                  <div className="ticket-divider px-6 sm:px-8 py-5 bg-[#050505] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        Ingressos a partir de
                      </span>
                      <span className="font-display text-3xl text-white">
                        {event.categories[0]?.priceLabel ?? "Consulte"}
                      </span>
                    </div>
                    <Link
                      href={`/eventos/${event.slug}`}
                      className="inline-flex items-center justify-center gap-2 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-xl tracking-wider px-6 py-3 transition-colors"
                    >
                      VER EVENTO E COMPRAR
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* LINE-UP COMPLETO EM CARDS */}
        {featured && featured.djs.length > 0 && (
          <section className="border-t-2 border-neutral-900 py-14 sm:py-20 px-4 sm:px-6 max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
                  ATRAÇÕES CONFIRMADAS
                </span>
                <h2 className="font-display text-5xl sm:text-6xl tracking-tight text-white mt-1">
                  LINE-UP DO BAILE
                </h2>
              </div>
              {featured.isDemo && (
                <span className="text-[11px] font-bold uppercase tracking-widest border border-neutral-700 px-3 py-1 text-neutral-300">
                  EVENTO EXEMPLO
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
              {featured.djs.map((artist) => (
                <div
                  key={artist.name}
                  className="border-2 border-neutral-800 bg-[#0A0A0A] hover:border-[#E10600] transition-colors flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-square overflow-hidden border-b-2 border-[#E10600]">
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
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h3 className="font-display text-2xl text-white leading-none">
                      {artist.name}
                    </h3>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#E10600] mt-2">
                      {artist.style}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* BLOCO DE TRANSPORTE (ÔNIBUS E VAN) */}
        <section id="transporte" className="bg-[#3D0000] border-y-4 border-[#E10600] py-16 sm:py-24 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
              <div>
                <span className="inline-block bg-black text-[#E10600] text-xs font-bold uppercase tracking-[0.2em] px-3 py-1 mb-3">
                  TRANSPORTE OFICIAL SUBVERSO
                </span>
                <h2 className="font-display text-5xl sm:text-7xl tracking-tight text-white leading-none">
                  ÔNIBUS E VAN
                </h2>
              </div>
              <p className="text-sm sm:text-base text-neutral-200 max-w-xl">
                Estoque independente do ingresso, com embarque organizado entre 20h30 e 21h15, retorno às 6h30, QR Code próprio e lista de passageiros por rota.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
              {(featured?.transports ?? []).map((vehicle) => (
                <div
                  key={vehicle.id}
                  className={`bg-black border-2 p-6 sm:p-8 ${
                    vehicle.type === "bus" ? "border-white" : "border-[#E10600]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <span
                      className={`font-display text-lg tracking-wider px-3 py-1 ${
                        vehicle.type === "bus"
                          ? "bg-[#E10600] text-white"
                          : "bg-white text-black"
                      }`}
                    >
                      {vehicle.name.toUpperCase()}
                    </span>
                    {vehicle.type === "bus" ? (
                      <Bus className="w-7 h-7 text-[#E10600]" aria-hidden="true" />
                    ) : (
                      <Users className="w-7 h-7 text-white" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-sm text-neutral-300 leading-relaxed mb-4">
                    {vehicle.description}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
                    <span>
                      Valor: <strong className="text-white text-base">{vehicle.priceLabel}</strong>
                    </span>
                    <span>
                      Capacidade: <strong className="text-white">{vehicle.available}/{vehicle.capacity} vagas</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {featured?.transports[0]?.routes && (
              <div className="bg-black/90 border-2 border-neutral-800 p-6 sm:p-8">
                <h3 className="font-display text-2xl sm:text-3xl tracking-wide text-white mb-5">
                  ROTAS E EMBARQUES (BOITUVA, TATUÍ E CAPELA DO ALTO)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {featured.transports[0].routes.map((route) => (
                    <div
                      key={route.id}
                      className="border border-neutral-800 bg-[#0A0A0A] p-5"
                    >
                      <div className="font-display text-2xl text-[#E10600] mb-2">
                        {route.city}
                      </div>
                      <p className="text-sm text-white font-semibold mb-1">
                        Ponto exato: {route.boardingPoint}
                      </p>
                      <p className="text-xs text-neutral-400">
                        Saída: {route.departureTime} • Retorno: 6h30
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex justify-start">
                  <Link
                    href={`/eventos/${featuredSlug}#transporte-evento`}
                    className="inline-flex items-center gap-3 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-2xl tracking-wider px-7 py-3.5 transition-colors"
                  >
                    ESCOLHER TRANSPORTE NO EVENTO
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* GALERIA DE FOTOS */}
        <section id="galeria" className="py-16 sm:py-24 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="mb-10 border-b-2 border-neutral-800 pb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
                ESTÉTICA DE RUA & ROOFTOP
              </span>
              <h2 className="font-display text-5xl sm:text-7xl tracking-tight text-white mt-1">
                GALERIA SUBVERSO
              </h2>
            </div>
            {featured?.isDemo && (
              <span className="text-[11px] font-bold uppercase tracking-widest border border-neutral-700 px-3 py-1 text-neutral-400">
                IMAGENS DEMONSTRATIVAS
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {(featured?.galleryUrls ?? [
              "/demo/flyer-baile.jpg",
              "/demo/gallery-1.jpg",
              "/demo/gallery-2.svg",
              "/demo/gallery-3.svg",
            ]).map((imgUrl, index) => (
              <div
                key={`${imgUrl}-${index}`}
                className="group relative border-2 border-neutral-800 bg-[#0A0A0A] hover:border-[#E10600] transition-colors overflow-hidden aspect-[4/5]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgUrl}
                  alt={`Galeria SUBVERSO ROOF ${index + 1}`}
                  className="w-full h-full object-cover grayscale contrast-125 group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-[#E10600]/20 mix-blend-multiply pointer-events-none" />
              </div>
            ))}
          </div>
        </section>

        {/* BLOCO INSTAGRAM E REDES */}
        <section className="bg-[#E10600] text-white border-t-4 border-black py-12 sm:py-16 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] bg-black text-white px-3 py-1">
                ACOMPANHE A CENA
              </span>
              <h2 className="font-display text-4xl sm:text-6xl tracking-tight mt-3">
                @SUBVERSOROOF NO INSTAGRAM
              </h2>
              <p className="text-sm sm:text-base text-white/90 mt-2 max-w-xl">
                Aftermovies, anúncios de line-up, abertura de lotes e informações em tempo real direto no perfil oficial.
              </p>
            </div>
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 bg-black hover:bg-white text-white hover:text-black font-display text-2xl tracking-wider px-8 py-4 transition-colors shrink-0"
            >
              <InstagramIcon className="w-6 h-6" />
              SEGUIR @SUBVERSOROOF
            </a>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <HomeContent />
    </Suspense>
  );
}
