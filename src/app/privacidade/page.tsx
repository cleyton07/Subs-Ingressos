import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SITE_CONFIG, getFeaturedEvent } from "@/lib/site-data";

export default function PrivacyPolicyPage() {
  const featured = getFeaturedEvent();

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <Header featuredEventSlug={featured.slug} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-neutral-400 hover:text-[#E10600] mb-8"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar para a página inicial
        </Link>

        <div className="flex items-center gap-3 text-[#E10600] mb-3">
          <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-[0.2em]">LGPD & SEGURANÇA</span>
        </div>

        <h1 className="font-display text-5xl sm:text-6xl tracking-tight text-white mb-8">
          POLÍTICA DE PRIVACIDADE
        </h1>

        <div className="space-y-8 text-sm sm:text-base text-neutral-300 leading-relaxed border-t-2 border-neutral-800 pt-8">
          <section>
            <h2 className="font-display text-2xl text-white mb-2">
              1. FINALIDADE DA COLETA DE DADOS
            </h2>
            <p>
              A plataforma oficial da {SITE_CONFIG.brandName} coleta nome completo, CPF, telefone com DDD, e-mail, cidade e ponto de embarque exclusivamente para:
            </p>
            <ul className="list-disc pl-6 mt-3 space-y-1.5 text-neutral-300">
              <li>Emissão nominal de ingressos e passes de transporte com QR Code único;</li>
              <li>Controle de limite de compras por CPF e prevenção a fraudes ou cambismo;</li>
              <li>Conferência de identidade na portaria e lista de passageiros de ônibus/van;</li>
              <li>Envio de confirmações de pagamento, ingressos e avisos operacionais do evento.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl text-white mb-2">
              2. PROTEÇÃO, ARMAZENAMENTO E COMPROVANTES
            </h2>
            <p>
              Dados sensíveis como CPF e telefone são armazenados de forma protegida e exibidos de maneira mascarada nos ingressos e telas de consulta. Comprovantes de pagamento enviados ficam em armazenamento privado com acesso restrito à equipe administrativa autorizada.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl text-white mb-2">
              3. COMPARTILHAMENTO E DIREITOS DO TITULAR
            </h2>
            <p>
              Não comercializamos dados pessoais. As informações são compartilhadas apenas quando estritamente necessário com o gateway de pagamento (Mercado Pago) para processamento do PIX e com o serviço de e-mail transacional para entrega dos ingressos. Para solicitar correção ou exclusão após o encerramento das obrigações legais do evento, entre em contato via {SITE_CONFIG.contactEmail}.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
