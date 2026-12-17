"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Copy, QrCode, Upload, AlertCircle, RefreshCw } from "lucide-react";

interface OrderPaymentClientProps {
  orderNumber: string;
  token: string;
  initialStatus: string;
  initialExpiresAt: string;
}

interface IssuedTicketView {
  id: string;
  ticketType: "entry" | "transport";
  holderName: string;
  holderCpfMasked: string;
  code: string;
  status: string;
  eventTitle: string;
  startsAt: string | null;
  venueName: string;
  categoryName: string | null;
  vehicleName: string | null;
  routeCity: string | null;
  boardingPoint: string | null;
  departureTime: string | null;
  qrDataUrl: string;
}

export function OrderPaymentClient({
  orderNumber,
  token,
  initialStatus,
  initialExpiresAt,
}: OrderPaymentClientProps) {
  const [status, setStatus] = useState(initialStatus);
  const [expiresAt, setExpiresAt] = useState(initialExpiresAt);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrCodeBase64, setQrCodeBase64] = useState<string | null>(null);
  const [receiptInfo, setReceiptInfo] = useState<{ status: string; reason: string | null } | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [loadingPix, setLoadingPix] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tickets, setTickets] = useState<IssuedTicketView[]>([]);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/status?token=${encodeURIComponent(token)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        status: string;
        expiresAt: string;
        pix: { qrCode: string; qrCodeBase64: string | null } | null;
        receipt: { status: string; reason: string | null } | null;
      };
      setStatus(data.status);
      setExpiresAt(data.expiresAt);
      if (data.pix) {
        setQrCode(data.pix.qrCode);
        setQrCodeBase64(data.pix.qrCodeBase64);
      }
      if (data.receipt) {
        setReceiptInfo(data.receipt);
      }
    } catch {
      // ignore transient poll error
    }
  }, [orderNumber, token]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchStatus());
    if (status === "paid" || status === "expired" || status === "rejected" || status === "cancelled") {
      return;
    }
    const timer = setInterval(() => {
      void fetchStatus();
    }, 5000);
    return () => clearInterval(timer);
  }, [fetchStatus, status]);

  async function handleGeneratePix() {
    setError(null);
    setMessage(null);
    setLoadingPix(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/pix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as {
        error?: string;
        qrCode?: string;
        qrCodeBase64?: string;
        expiresAt?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Não foi possível gerar o PIX.");
        return;
      }
      setQrCode(data.qrCode ?? null);
      setQrCodeBase64(data.qrCodeBase64 ?? null);
      if (data.expiresAt) setExpiresAt(data.expiresAt);
    } catch {
      setError("Erro ao conectar com o servidor PIX.");
    } finally {
      setLoadingPix(false);
    }
  }

  async function handleCopyPix() {
    if (!qrCode) return;
    await navigator.clipboard.writeText(qrCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function handleUploadReceipt(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Selecione um arquivo JPG, PNG ou PDF.");
      return;
    }
    setError(null);
    setMessage(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("token", token);
      fd.append("file", file);
      const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/receipt`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Falha ao enviar comprovante.");
        return;
      }
      setMessage(data.message ?? "Comprovante enviado para análise.");
      setFile(null);
      await fetchStatus();
    } catch {
      setError("Erro ao enviar comprovante.");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    if (status !== "paid") return;
    void fetch(
      `/api/orders/${encodeURIComponent(orderNumber)}/tickets?token=${encodeURIComponent(token)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tickets?: IssuedTicketView[] } | null) => {
        if (data?.tickets) setTickets(data.tickets);
      })
      .catch(() => {});
  }, [status, orderNumber, token]);

  if (status === "paid") {
    return (
      <div className="space-y-6">
        <div className="border-2 border-emerald-500 bg-emerald-950/30 p-6 space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 font-display text-3xl">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            PAGAMENTO CONFIRMADO!
          </div>
          <p className="text-sm text-neutral-200">
            Apresente os QR Codes abaixo na portaria (ou no embarque do transporte) junto com documento oficial com foto.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tickets.map((t) => (
            <div key={t.id} className="ticket-card flex flex-col">
              <div className="bg-[#E10600] text-white px-5 py-3 flex items-center justify-between">
                <span className="font-display text-lg tracking-wider">
                  {t.ticketType === "transport" ? "PASSE TRANSPORTE" : "INGRESSO SUBVERSO"}
                </span>
                <span className="bg-black text-white text-[11px] font-bold uppercase px-2 py-0.5">
                  {t.status}
                </span>
              </div>

              <div className="p-5 space-y-3 flex-1">
                <h3 className="font-display text-2xl text-white leading-none">{t.eventTitle}</h3>
                <div className="text-xs text-neutral-300 space-y-1">
                  <div><strong>Titular:</strong> {t.holderName}</div>
                  <div><strong>CPF:</strong> {t.holderCpfMasked}</div>
                  {t.ticketType === "entry" ? (
                    <div><strong>Categoria:</strong> {t.categoryName}</div>
                  ) : (
                    <>
                      <div><strong>Veículo:</strong> {t.vehicleName}</div>
                      <div><strong>Embarque:</strong> {t.routeCity} — {t.boardingPoint} ({t.departureTime})</div>
                    </>
                  )}
                </div>
              </div>

              <div className="ticket-divider p-5 bg-black flex flex-col items-center gap-3">
                <div className="bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.qrDataUrl} alt={`QR Code ${t.code}`} className="w-44 h-44" />
                </div>
                <span className="font-mono text-sm font-bold tracking-widest text-white">
                  {t.code}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === "refund_review") {
    return (
      <div className="border-2 border-amber-500 bg-amber-950/30 p-5 text-sm text-amber-100">
        Pagamento recebido após a expiração da reserva ou com divergência de valor. Este pedido entrou na fila de revisão/estorno pela equipe sem ultrapassar a capacidade do evento.
      </div>
    );
  }

  if (status === "expired" || status === "rejected" || status === "cancelled") {
    return (
      <div className="border-2 border-[#E10600] bg-[#3D0000] p-5 text-sm text-white space-y-2">
        <div className="font-display text-2xl">PEDIDO {status.toUpperCase()}</div>
        {receiptInfo?.reason && (
          <p className="text-xs text-neutral-200">Motivo: {receiptInfo.reason}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="flex items-start gap-2 bg-[#3D0000] border border-[#E10600] p-4 text-xs text-white">
          <AlertCircle className="w-4 h-4 text-[#E10600] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="border border-white bg-neutral-900 p-4 text-xs text-white">
          {message}
        </div>
      )}

      {/* BLOCO PIX */}
      <div className="border-2 border-neutral-800 bg-black p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
              PAGAMENTO VIA PIX
            </span>
            <p className="text-xs text-neutral-400 mt-1">
              Expira em: {new Date(expiresAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
            </p>
          </div>
          <button
            type="button"
            onClick={fetchStatus}
            className="inline-flex items-center gap-1.5 border border-neutral-700 px-3 py-1.5 text-xs uppercase hover:border-white"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Atualizar status
          </button>
        </div>

        {!qrCode ? (
          <button
            type="button"
            onClick={handleGeneratePix}
            disabled={loadingPix}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#E10600] hover:bg-white hover:text-black text-white font-display text-2xl tracking-wider py-3.5 transition-colors disabled:opacity-50"
          >
            <QrCode className="w-5 h-5" aria-hidden="true" />
            {loadingPix ? "GERANDO PIX..." : "GERAR QR CODE PIX"}
          </button>
        ) : (
          <div className="space-y-4">
            {qrCodeBase64 && (
              <div className="bg-white p-4 inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/png;base64,${qrCodeBase64}`}
                  alt="QR Code PIX Mercado Pago"
                  className="w-52 h-52"
                />
              </div>
            )}
            <div>
              <span className="block text-xs uppercase text-neutral-400 mb-1">
                PIX Copia e Cola
              </span>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={qrCode}
                  className="flex-1 bg-[#0A0A0A] border border-neutral-700 px-3 py-2 text-xs font-mono text-neutral-200"
                />
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="inline-flex items-center gap-1.5 bg-[#E10600] px-4 py-2 text-xs font-bold uppercase"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copied ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ENVIO DE COMPROVANTE */}
      <form onSubmit={handleUploadReceipt} className="border-2 border-neutral-800 bg-black p-5 space-y-3">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E10600]">
          ENVIAR COMPROVANTE (OPCIONAL — ANÁLISE MANUAL)
        </div>
        <p className="text-xs text-neutral-400">
          Formatos aceitos: JPG, PNG ou PDF até 5 MB. O envio do comprovante não aprova o ingresso automaticamente.
        </p>
        <input
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-xs text-neutral-300 file:mr-4 file:py-2 file:px-4 file:border-0 file:bg-neutral-800 file:text-white hover:file:bg-[#E10600]"
        />
        <button
          type="submit"
          disabled={uploading || !file}
          className="inline-flex items-center gap-2 border-2 border-white px-5 py-2.5 font-display text-lg tracking-wider hover:bg-white hover:text-black transition-colors disabled:opacity-40"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          {uploading ? "ENVIANDO..." : "ENVIAR COMPROVANTE"}
        </button>
      </form>
    </div>
  );
}
