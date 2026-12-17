import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMercadoPagoWebhookSignature } from "../mercadopago";
import { detectReceiptMimeByMagicBytes } from "../receipt-validation";

describe("Etapa 5 - PIX, Webhook e Validação de Comprovantes", () => {
  it("valida assinatura HMAC-SHA256 do webhook do Mercado Pago", () => {
    const secret = "webhook-secret-test";
    const dataId = "123456789";
    const requestId = "req-abc-123";
    const ts = "1700000000";
    const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
    const v1 = crypto.createHmac("sha256", secret).update(manifest).digest("hex");

    expect(
      verifyMercadoPagoWebhookSignature({
        xSignature: `ts=${ts},v1=${v1}`,
        xRequestId: requestId,
        dataId,
        secret,
      })
    ).toBe(true);

    expect(
      verifyMercadoPagoWebhookSignature({
        xSignature: `ts=${ts},v1=${"0".repeat(64)}`,
        xRequestId: requestId,
        dataId,
        secret,
      })
    ).toBe(false);

    expect(
      verifyMercadoPagoWebhookSignature({
        xSignature: null,
        xRequestId: requestId,
        dataId,
        secret,
      })
    ).toBe(false);
  });

  it("detecta apenas JPG, PNG e PDF reais via magic bytes", () => {
    expect(detectReceiptMimeByMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "image/jpeg"
    );
    expect(
      detectReceiptMimeByMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe("image/png");
    expect(detectReceiptMimeByMagicBytes(Buffer.from("%PDF-1.7"))).toBe("application/pdf");

    // Bloqueia executável ou texto disfarçado
    expect(detectReceiptMimeByMagicBytes(Buffer.from("MZ\x90\x00"))).toBeNull();
    expect(detectReceiptMimeByMagicBytes(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });
});
