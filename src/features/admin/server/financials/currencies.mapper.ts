import { Prisma } from "@prisma/client";
import { CURRENCY_METADATA_DEFAULTS, currencyDecimals } from "@/shared/lib/money";
import type { AdminCurrencyItem } from "../../types/admin.types";

export interface CurrencyRecordLike {
  code: string;
  nameAr: string;
  nameEn?: string | null;
  symbol: string;
  symbolEn?: string | null;
  decimals?: number | null;
  exchangeRateToUSD: number;
  isBaseCurrency: boolean;
  isActive: boolean;
  isRateLocked?: boolean | null;
  fxRateSource?: string | null;
  fxRateUpdatedAt?: Date | null;
  autoDetectCountries: string[];
  updatedAt: Date;
}

export function formatCurrency(c: CurrencyRecordLike): AdminCurrencyItem {
  const code = c.code.toUpperCase();
  const meta = CURRENCY_METADATA_DEFAULTS[code];
  return {
    code,
    nameAr: c.nameAr,
    nameEn: c.nameEn ?? meta?.nameEn ?? null,
    symbol: c.symbol,
    symbolEn: c.symbolEn ?? meta?.symbolEn ?? null,
    decimals: currencyDecimals(code, c.decimals),
    exchangeRateToUSD: c.exchangeRateToUSD,
    isBaseCurrency: c.isBaseCurrency,
    isActive: c.isActive,
    isRateLocked: Boolean(c.isRateLocked),
    fxRateSource: c.fxRateSource || "SEED",
    fxRateUpdatedAt: c.fxRateUpdatedAt instanceof Date ? c.fxRateUpdatedAt.toISOString() : null,
    autoDetectCountries: c.autoDetectCountries,
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  ) || Boolean(err && typeof err === "object" && (err as { code?: string }).code === "P2002");
}
