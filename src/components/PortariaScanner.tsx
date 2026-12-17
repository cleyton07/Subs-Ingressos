"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { Camera, CheckCircle2, LogOut, QrCode, Users, XCircle } from "lucide-react";

interface CheckinFeedback {
  allowed: boolean;
  status: string;
  error?: string;
  ticket?: {
    code: string;
    ticketType: string;
    holderName: string;
    holderCpfMasked: string;
    eventTitle: string;
    categoryOrVehicle: string;
    usedAtFormatted: string | null;
  };
}

interface PassengerRow {
  id: string;
  code: string;
  holder_name: string;
  holder_cpf_masked: string;
  status: string;
  event_title: string;
  vehicle_type: string;
  vehicle_name: string;
  city: string | null;
  boarding_point: string | null;
  departure_time: string | null;
}

export function PortariaScanner({
  staffName,
  staffRole,
}: {
  staffName: string;
  staffRole: "admin" | "portaria";
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"scanner" | "passengers">("scanner");
  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<CheckinFeedback | null>(null);
  const [passengers, setPassengers] = useState<PassengerRow[]>([]);
  const [cityFilter, setCityFilter] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cooldownRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const performCheckin = useCallback(async (payload: { qrToken?: string; code?: string }) => {
    try {
      const res = await fetch("/api/portaria/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as CheckinFeedback;
      setFeedback(data);
    } catch {
      setFeedback({
        allowed: false,
        status: "network_error",
        error: "Erro de conexão ao validar ingresso.",
      });
    }
  }, []);

  useEffect(() => {
    if (!cameraActive) return;

    let rafId = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imageData.data, imageData.width, imageData.height);
          if (qr?.data && Date.now() > cooldownRef.current) {
            cooldownRef.current = Date.now() + 2500;
            void performCheckin({ qrToken: qr.data });
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [cameraActive, performCheckin]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  async function startCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        "Não foi possível acessar a câmera. Permita o uso da câmera no navegador ou use a validação manual pelo código."
      );
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await performCheckin({ code: manualCode.trim() });
    setManualCode("");
  }

  const loadPassengers = useCallback(async () => {
    const qs = cityFilter ? `?city=${encodeURIComponent(cityFilter)}` : "";
    const res = await fetch(`/api/portaria/passengers${qs}`);
    if (res.ok) {
      const data = (await res.json()) as { passengers: PassengerRow[] };
      setPassengers(data.passengers);
    }
  }, [cityFilter]);

  useEffect(() => {
    if (tab === "passengers") {
      void Promise.resolve().then(() => loadPassengers());
    }
  }, [tab, loadPassengers]);

  async function handleLogout() {
    stopCamera();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="border-b-2 border-[#E10600] bg-[#0A0A0A] px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
              PORTARIA SUBVERSO • {staffName}
            </span>
            <h1 className="font-display text-3xl text-white leading-none">
              CONTROLE DE ACESSO
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {staffRole === "admin" && (
              <Link
                href="/admin"
                className="border border-neutral-700 px-3 py-2 text-xs font-bold uppercase hover:border-white"
              >
                Painel Admin
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 bg-[#E10600] px-3 py-2 text-xs font-bold uppercase"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setTab("scanner")}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase border-2 ${
              tab === "scanner"
                ? "bg-[#E10600] border-[#E10600] text-white"
                : "bg-black border-neutral-800 text-neutral-300"
            }`}
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            Leitor QR Code
          </button>
          <button
            type="button"
            onClick={() => setTab("passengers")}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase border-2 ${
              tab === "passengers"
                ? "bg-[#E10600] border-[#E10600] text-white"
                : "bg-black border-neutral-800 text-neutral-300"
            }`}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            Passageiros por Rota
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {tab === "scanner" && (
          <div className="space-y-6">
            {feedback && (
              <div
                role="status"
                className={`border-4 p-6 space-y-2 ${
                  feedback.allowed
                    ? "border-emerald-500 bg-emerald-950/40"
                    : "border-[#E10600] bg-[#3D0000]"
                }`}
              >
                <div className="flex items-center gap-3 font-display text-4xl">
                  {feedback.allowed ? (
                    <>
                      <CheckCircle2 className="w-9 h-9 text-emerald-400" aria-hidden="true" />
                      ENTRADA LIBERADA
                    </>
                  ) : (
                    <>
                      <XCircle className="w-9 h-9 text-[#E10600]" aria-hidden="true" />
                      ACESSO BLOQUEADO
                    </>
                  )}
                </div>
                {feedback.error && <p className="text-sm font-bold text-white">{feedback.error}</p>}
                {feedback.ticket && (
                  <div className="text-sm text-neutral-200 space-y-1 pt-2 border-t border-white/20">
                    <div><strong>Nome:</strong> {feedback.ticket.holderName} ({feedback.ticket.holderCpfMasked})</div>
                    <div><strong>Evento:</strong> {feedback.ticket.eventTitle}</div>
                    <div><strong>Categoria/Transporte:</strong> {feedback.ticket.categoryOrVehicle}</div>
                    <div><strong>Código:</strong> <span className="font-mono">{feedback.ticket.code}</span></div>
                  </div>
                )}
              </div>
            )}

            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl text-white">CÂMERA DA PORTARIA</h2>
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 bg-[#E10600] px-4 py-2 text-xs font-bold uppercase"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    Abrir Câmera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="border border-white px-4 py-2 text-xs font-bold uppercase"
                  >
                    Parar Câmera
                  </button>
                )}
              </div>

              {cameraError && (
                <div className="bg-[#3D0000] border border-[#E10600] p-3 text-xs text-white">
                  {cameraError}
                </div>
              )}

              <div className="relative bg-black border border-neutral-800 overflow-hidden">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full max-h-80 object-cover ${cameraActive ? "block" : "hidden"}`}
                />
                <canvas ref={canvasRef} className="hidden" />
                {!cameraActive && (
                  <div className="py-12 text-center text-xs text-neutral-500">
                    Clique em &ldquo;Abrir Câmera&rdquo; para ler QR Codes em tempo real.
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 space-y-3">
              <label htmlFor="manual-ticket-code" className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Validação manual por código (ex: SR-A1B2C3D4)
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-ticket-code"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="SR-XXXXXXXX"
                  className="flex-1 bg-black border-2 border-neutral-700 px-3 py-2.5 text-sm font-mono uppercase focus:border-[#E10600] focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-[#E10600] px-5 py-2.5 font-display text-xl tracking-wider"
                >
                  VALIDAR
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === "passengers" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 items-center">
              <input
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="Filtrar cidade (Boituva, Tatuí, Capela do Alto...)"
                className="flex-1 min-w-[220px] bg-[#0A0A0A] border-2 border-neutral-700 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={loadPassengers}
                className="bg-[#E10600] px-4 py-2 text-xs font-bold uppercase"
              >
                Filtrar
              </button>
            </div>

            <div className="border-2 border-neutral-800 bg-[#0A0A0A] p-5 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-neutral-800 text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="py-2 pr-4">Código</th>
                    <th className="py-2 pr-4">Passageiro</th>
                    <th className="py-2 pr-4">Veículo</th>
                    <th className="py-2 pr-4">Cidade / Embarque</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {passengers.map((p) => (
                    <tr key={p.id} className="border-b border-neutral-900">
                      <td className="py-2.5 pr-4 font-mono text-xs">{p.code}</td>
                      <td className="py-2.5 pr-4">{p.holder_name} ({p.holder_cpf_masked})</td>
                      <td className="py-2.5 pr-4">{p.vehicle_name}</td>
                      <td className="py-2.5 pr-4">
                        {p.city} — {p.boarding_point} ({p.departure_time})
                      </td>
                      <td className="py-2.5 uppercase font-bold text-xs">{p.status}</td>
                    </tr>
                  ))}
                  {!passengers.length && (
                    <tr>
                      <td colSpan={5} className="py-4 text-neutral-500">
                        Nenhum passageiro encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
