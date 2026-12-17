import { describe, expect, it } from "vitest";
import { generateQrDataUrl } from "../tickets-email";

describe("Etapa 6 - QR Code e Portaria", () => {
  it("gera imagem PNG base64 válida para QR Code de ingresso", async () => {
    const dataUrl = await generateQrDataUrl("subverso-qr-token-exemplo-123");
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });
});
