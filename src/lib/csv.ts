import { sanitizeCsvCell } from "./security";

/**
 * Builds an Excel-compatible UTF-8 CSV with BOM and formula-injection protection.
 */
export function buildCsvReport(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(";");
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(";"));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}
