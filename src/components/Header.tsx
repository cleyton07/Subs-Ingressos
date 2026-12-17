"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, Ticket } from "lucide-react";

interface HeaderProps {
  featuredEventSlug: string;
}

const NAV_LINKS = [
  { href: "/#eventos", label: "Eventos" },
  { href: "/#transporte", label: "Transporte" },
  { href: "/#galeria", label: "Galeria" },
  { href: "/#contato", label: "Contato" },
];

export function Header({ featuredEventSlug }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-black/95 backdrop-blur-sm border-b-2 border-[#E10600]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E10600]"
          aria-label="SUBVERSO ROOF - Página inicial"
        >
          <span className="w-9 h-9 sm:w-10 sm:h-10 bg-[#E10600] text-white flex items-center justify-center border-2 border-white font-display text-xl leading-none">
            SR
          </span>
          <span className="font-display text-2xl sm:text-3xl tracking-wider text-white group-hover:text-[#E10600] transition-colors">
            SUBVERSO ROOF
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7" aria-label="Navegação principal">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-300 hover:text-white transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`/eventos/${featuredEventSlug}#comprar`}
            className="inline-flex items-center gap-2 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-lg tracking-wider px-5 py-2.5 border-2 border-[#E10600] hover:border-white transition-colors"
          >
            <Ticket className="w-4 h-4" aria-hidden="true" />
            COMPRAR INGRESSOS
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 border-2 border-neutral-700 text-white hover:border-[#E10600]"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
        >
          {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {menuOpen && (
        <div
          id="mobile-menu"
          className="md:hidden bg-black border-t-2 border-neutral-800 px-4 py-6 flex flex-col gap-4"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="font-display text-2xl tracking-wider text-white hover:text-[#E10600] py-1 border-b border-neutral-900"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`/eventos/${featuredEventSlug}#comprar`}
            onClick={() => setMenuOpen(false)}
            className="mt-2 inline-flex items-center justify-center gap-2 bg-[#E10600] text-white font-display text-2xl tracking-wider px-5 py-3.5 text-center"
          >
            <Ticket className="w-5 h-5" aria-hidden="true" />
            COMPRAR INGRESSOS
          </Link>
        </div>
      )}
    </header>
  );
}
