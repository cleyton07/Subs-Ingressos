import Link from "next/link";
import { Mail, Phone, ShieldCheck } from "lucide-react";
import { InstagramIcon } from "@/components/InstagramIcon";
import { SITE_CONFIG } from "@/lib/site-data";

export function Footer() {
  return (
    <footer id="contato" className="bg-black border-t-4 border-[#E10600] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="w-9 h-9 bg-[#E10600] text-white flex items-center justify-center border-2 border-white font-display text-lg">
              SR
            </span>
            <span className="font-display text-3xl tracking-wider text-white">
              {SITE_CONFIG.brandName}
            </span>
          </div>
          <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
            {SITE_CONFIG.heroNote}
          </p>
        </div>

        <div>
          <h2 className="font-display text-xl tracking-wider text-[#E10600] mb-4">
            CONTATO E ATENDIMENTO
          </h2>
          <ul className="space-y-3 text-sm text-neutral-300">
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
              <span>{SITE_CONFIG.contactEmail}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
              <span>{SITE_CONFIG.contactWhatsApp}</span>
            </li>
            <li>
              <a
                href={SITE_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 text-white hover:text-[#E10600] transition-colors font-semibold"
              >
                <InstagramIcon className="w-4 h-4 text-[#E10600] shrink-0" />
                <span>{SITE_CONFIG.instagramHandle}</span>
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-xl tracking-wider text-[#E10600] mb-4">
            INFORMAÇÕES LEGAIS
          </h2>
          <ul className="space-y-3 text-sm text-neutral-300">
            <li>
              <Link
                href="/privacidade"
                className="inline-flex items-center gap-2 hover:text-white underline underline-offset-4 decoration-[#E10600]"
              >
                <ShieldCheck className="w-4 h-4 text-[#E10600] shrink-0" aria-hidden="true" />
                Política de Privacidade e LGPD
              </Link>
            </li>
            <li>
              <Link
                href="/admin/login"
                className="text-neutral-400 hover:text-white underline underline-offset-4 decoration-neutral-700"
              >
                Acesso da Equipe (Admin / Portaria)
              </Link>
            </li>
            <li className="text-neutral-500 text-xs">
              Fuso horário oficial das vendas e embarques: America/Sao_Paulo.
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-neutral-900 bg-[#050505] py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
          <span>© 2026 {SITE_CONFIG.brandName}. Todos os direitos reservados.</span>
          <span>Ingressos nominais com validação única via QR Code.</span>
        </div>
      </div>
    </footer>
  );
}
