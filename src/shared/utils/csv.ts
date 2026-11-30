const FORMULA_PREFIX_REGEX = /^[\t\r\n =+\-@]/;

/**
 * Escapes CSV cell values cleanly and neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safeValue = FORMULA_PREFIX_REGEX.test(raw) ? `'${raw}` : raw;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export function toCsvContent(rows: Array<Array<unknown>>): string {
  return `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n")}`;
}
