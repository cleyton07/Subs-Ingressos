"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Lock, AlertCircle } from "lucide-react";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error ?? "Falha ao autenticar.");
        return;
      }
      router.push(data.redirectTo ?? "/admin");
      router.refresh();
    } catch {
      setError("Erro de conexão ao tentar entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-[#3D0000] border-2 border-[#E10600] p-3.5 text-sm text-white"
        >
          <AlertCircle className="w-4 h-4 text-[#E10600] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="staff-email"
          className="block text-xs font-bold uppercase tracking-widest text-neutral-300 mb-2"
        >
          E-mail da equipe
        </label>
        <input
          id="staff-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="equipe@subversoroof.com.br"
          className="w-full bg-black border-2 border-neutral-700 text-white px-4 py-3 text-sm focus:border-[#E10600] focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="staff-password"
          className="block text-xs font-bold uppercase tracking-widest text-neutral-300 mb-2"
        >
          Senha
        </label>
        <input
          id="staff-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full bg-black border-2 border-neutral-700 text-white px-4 py-3 text-sm focus:border-[#E10600] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-2xl tracking-wider py-3.5 transition-colors disabled:opacity-50"
      >
        <Lock className="w-5 h-5" aria-hidden="true" />
        {loading ? "AUTENTICANDO..." : "ENTRAR NO PAINEL"}
      </button>
    </form>
  );
}
