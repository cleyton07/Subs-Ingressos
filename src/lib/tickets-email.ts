import QRCode from "qrcode";
import { query } from "./db";

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
}

/**
 * Sends transactional email with secure ticket link via Resend REST API.
 * Never throws so an email provider outage does not roll back a confirmed payment.
 */
export async function sendOrderConfirmedEmail(orderId: string): Promise<{ sent: boolean; reason?: string }> {
  if (!isEmailConfigured()) {
    return { sent: false, reason: "RESEND_API_KEY ou EMAIL_FROM não configurados." };
  }

  try {
    const res = await query<{
      order_number: string;
      buyer_name: string;
      buyer_email: string;
      event_title: string;
      venue_name: string;
    }>(
      `SELECT o.order_number, o.buyer_name, o.buyer_email, e.title AS event_title, e.venue_name
       FROM orders o
       JOIN events e ON e.id = o.event_id
       WHERE o.id = $1 LIMIT 1`,
      [orderId]
    );

    const order = res.rows[0];
    if (!order) return { sent: false, reason: "Pedido não encontrado." };

    const ticketsRes = await query<{ code: string; ticket_type: string }>(
      "SELECT code, ticket_type FROM tickets WHERE order_id = $1 ORDER BY created_at ASC",
      [orderId]
    );

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
    const ticketCodesHtml = ticketsRes.rows
      .map(
        (t) =>
          `<li style="margin:6px 0;font-family:monospace;"><strong>${t.code}</strong> (${t.ticket_type === "transport" ? "Transporte" : "Ingresso"})</li>`
      )
      .join("");

    const html = `
      <div style="background:#000;color:#fff;padding:24px;font-family:Arial,sans-serif;border:2px solid #E10600;">
        <h1 style="color:#E10600;margin:0 0 8px 0;">SUBVERSO ROOF</h1>
        <p style="margin:0 0 16px 0;">Olá, <strong>${order.buyer_name}</strong>! Seu pagamento do pedido <strong>${order.order_number}</strong> foi confirmado.</p>
        <p style="margin:0 0 8px 0;"><strong>Evento:</strong> ${order.event_title}</p>
        <p style="margin:0 0 16px 0;"><strong>Local:</strong> ${order.venue_name}</p>
        <p style="margin:0 0 8px 0;"><strong>Códigos emitidos:</strong></p>
        <ul style="padding-left:18px;margin:0 0 18px 0;">${ticketCodesHtml}</ul>
        <p style="font-size:12px;color:#b3b3b3;">
          Acesse seus QR Codes pelo link seguro salvo no momento da compra em ${appUrl}. Apresente documento oficial com foto na portaria.
        </p>
      </div>
    `;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [order.buyer_email],
        subject: `Seus ingressos SUBVERSO ROOF — Pedido ${order.order_number}`,
        html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("[email-resend]", errText);
      return { sent: false, reason: "Falha na API do Resend." };
    }

    return { sent: true };
  } catch (err) {
    console.error("[email-resend]", err);
    return { sent: false, reason: "Erro inesperado ao enviar e-mail." };
  }
}
