import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getStaffSession } from "@/lib/auth";

async function AdminLoginContent() {
  const session = await getStaffSession();
  if (session) {
    redirect(session.role === "portaria" ? "/portaria" : "/admin");
  }

  return (
    <div className="min-h-screen bg-black text-white bg-flyer-grid flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-neutral-400 hover:text-[#E10600] mb-6"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar ao site
        </Link>

        <div className="border-2 border-[#E10600] bg-[#0A0A0A] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E10600] mb-2">
            <Shield className="w-4 h-4" aria-hidden="true" />
            ACESSO RESTRITO
          </div>
          <h1 className="font-display text-4xl sm:text-5xl text-white mb-2">
            SUBVERSO STAFF
          </h1>
          <p className="text-xs text-neutral-400 mb-6">
            Login exclusivo para administradores e equipe de portaria. Todas as ações são registradas em auditoria.
          </p>

          <AdminLoginForm />
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <AdminLoginContent />
    </Suspense>
  );
}
