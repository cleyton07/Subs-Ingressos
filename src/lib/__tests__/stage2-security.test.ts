import { beforeAll, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  decryptPII,
  encryptPII,
  hashLookup,
  hashPassword,
  maskCPF,
  maskPhone,
  sanitizeCsvCell,
  validateCPF,
  verifyPassword,
} from "../security";
import { createSessionToken, verifySessionToken } from "../auth";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-session-secret-with-at-least-32-bytes";
  process.env.DATA_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
});

describe("Etapa 2 - Segurança, Criptografia e LGPD", () => {
  it("gera hash scrypt e valida senha corretamente", () => {
    const hash = hashPassword("SenhaForte#2026");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("SenhaForte#2026", hash)).toBe(true);
    expect(verifyPassword("SenhaErrada", hash)).toBe(false);
  });

  it("valida dígitos verificadores de CPF e mascara CPF/telefone", () => {
    expect(validateCPF("52998224725")).toBe(true);
    expect(validateCPF("529.982.247-25")).toBe(true);
    expect(validateCPF("52998224726")).toBe(false);
    expect(validateCPF("11111111111")).toBe(false);
    expect(maskCPF("52998224725")).toBe("***.982.247-**");
    expect(maskPhone("15991234567")).toBe("(15) *****-4567");
  });

  it("criptografa e descriptografa PII com AES-256-GCM e detecta adulteração", () => {
    const encrypted = encryptPII("52998224725");
    expect(encrypted).not.toContain("52998224725");
    expect(decryptPII(encrypted)).toBe("52998224725");

    const tampered = `${encrypted.slice(0, -2)}00`;
    expect(() => decryptPII(tampered)).toThrow();
  });

  it("gera hash determinístico para busca de CPF", () => {
    expect(hashLookup("52998224725")).toBe(hashLookup("52998224725"));
    expect(hashLookup("52998224725")).not.toBe(hashLookup("12345678909"));
  });

  it("protege exportações CSV contra formula injection", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(sanitizeCsvCell("+123")).toBe(`"'+123"`);
    expect(sanitizeCsvCell("-100")).toBe(`"'-100"`);
    expect(sanitizeCsvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(sanitizeCsvCell("Normal")).toBe(`"Normal"`);
  });

  it("aplica rate limit por janela deslizante", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("cria e verifica token de sessão assinado e rejeita adulteração", () => {
    const token = createSessionToken({
      userId: "user-1",
      name: "Admin",
      email: "admin@subversoroof.com.br",
      role: "admin",
    });
    const verified = verifySessionToken(token);
    expect(verified?.userId).toBe("user-1");
    expect(verified?.role).toBe("admin");

    const tampered = `${token.slice(0, -3)}xxx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });
});
