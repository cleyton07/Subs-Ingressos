export const SAO_PAULO_TIMEZONE = "America/Sao_Paulo";

/**
 * Formats integer cents to BRL currency string (e.g. 5000 -> "R$ 50,00").
 */
export function formatCentsToBRL(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new Error("O valor em centavos deve ser um inteiro não negativo.");
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/**
 * Formats an ISO timestamp or Date in America/Sao_Paulo timezone.
 */
export function formatDateTimeSP(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error("Data inválida.");
  }
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
