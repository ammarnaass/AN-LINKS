import { SAUDI_BANKS, type SaudiBank } from "../constants/saudi-banks";

export type { SaudiBank };

export function getBankByCode(code: string): SaudiBank | null {
  return SAUDI_BANKS[code] ?? null;
}

export function detectBankFromIban(iban: string): SaudiBank | null {
  const clean = iban.replace(/\s+/g, "").toUpperCase();
  if (!clean.startsWith("SA") || clean.length < 6) return null;
  const bankCode = clean.slice(4, 6);
  return getBankByCode(bankCode);
}
