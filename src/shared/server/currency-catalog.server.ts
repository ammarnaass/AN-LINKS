import { prisma } from "@/shared/db";
import {
  BASELINE_RATES_TO_USD,
  CURRENCY_METADATA_DEFAULTS,
  CurrencySpec,
  PublicCurrencyDTO,
  convertMoney,
  currencyDecimals,
  normalizeCurrencyCode,
} from "@/shared/lib/money";

export {
  fetchLiveExchangeRatesFromProvider,
  syncLiveExchangeRates,
  type LiveForexFetchResult,
  type SkippedCurrencySyncItem,
  type SyncLiveExchangeRatesResult,
} from "./currency-sync.server";

export interface CurrencyConfigRowLike {
  code: string;
  nameAr?: string | null;
  nameEn?: string | null;
  symbol?: string | null;
  symbolEn?: string | null;
  decimals?: number | null;
  exchangeRateToUSD: number;
  isBaseCurrency?: boolean | null;
  isActive?: boolean | null;
  isRateLocked?: boolean | null;
  fxRateSource?: string | null;
  fxRateUpdatedAt?: Date | string | null;
  autoDetectCountries?: string[] | null;
}

export interface CurrencyCatalog {
  currencies: CurrencySpec[];
  baseCurrency: string;
  baseSpec: CurrencySpec;
  rateMap: Record<string, CurrencySpec>;
  numericRateMap: Record<string, number>;
}

export interface CurrencyCatalogDbLike {
  currencyConfig?: {
    findMany?: (args?: Record<string, unknown>) => PromiseLike<CurrencyConfigRowLike[]>;
    update?: (args: Record<string, unknown>) => PromiseLike<unknown>;
  };
  $transaction?: <T>(fn: (tx: unknown) => Promise<T>) => Promise<T>;
}

function toCurrencySpec(row: CurrencyConfigRowLike): CurrencySpec {
  const code = normalizeCurrencyCode(row.code);
  const meta = CURRENCY_METADATA_DEFAULTS[code];
  return {
    code,
    nameAr: row.nameAr || meta?.nameAr || code,
    nameEn: row.nameEn || meta?.nameEn || code,
    symbol: row.symbol || meta?.symbol || code,
    symbolEn: row.symbolEn || meta?.symbolEn || (code === "SAR" ? "SAR" : row.symbol || code),
    decimals: currencyDecimals(code, row.decimals),
    exchangeRateToUSD:
      Number.isFinite(Number(row.exchangeRateToUSD)) && Number(row.exchangeRateToUSD) > 0
        ? Number(row.exchangeRateToUSD)
        : BASELINE_RATES_TO_USD[code] ?? 1.0,
    isBaseCurrency: Boolean(row.isBaseCurrency),
    isActive: row.isActive ?? true,
    isRateLocked: row.isRateLocked ?? code === "USD",
    fxRateSource: row.fxRateSource || "SEED",
    fxRateUpdatedAt: row.fxRateUpdatedAt ?? null,
    autoDetectCountries: Array.isArray(row.autoDetectCountries) ? row.autoDetectCountries : [],
  };
}

function resolveDefaultCatalog(rows: CurrencySpec[]): CurrencyCatalog {
  const rateMap: Record<string, CurrencySpec> = {};
  const numericRateMap: Record<string, number> = { ...BASELINE_RATES_TO_USD };

  for (const spec of rows) {
    rateMap[spec.code] = spec;
    if (spec.exchangeRateToUSD > 0) {
      numericRateMap[spec.code] = spec.exchangeRateToUSD;
    }
  }

  const baseSpec =
    rows.find((c) => c.isBaseCurrency && c.isActive) ||
    rows.find((c) => c.isBaseCurrency) ||
    rows.find((c) => c.code === "SAR") || {
      code: "SAR",
      nameAr: "ريال سعودي",
      nameEn: "Saudi Riyal",
      symbol: "ر.س",
      symbolEn: "SAR",
      decimals: 2,
      exchangeRateToUSD: BASELINE_RATES_TO_USD.SAR,
      isBaseCurrency: true,
      isActive: true,
      isRateLocked: false,
      fxRateSource: "SEED",
      fxRateUpdatedAt: null,
      autoDetectCountries: ["SA"],
    };

  if (!rateMap[baseSpec.code]) {
    rateMap[baseSpec.code] = baseSpec;
  }

  return {
    currencies: rows,
    baseCurrency: baseSpec.code,
    baseSpec,
    rateMap,
    numericRateMap,
  };
}

/**
 * Request-scoped currency catalog loader accepting optional `db` for transactional and mock safety.
 */
export async function getCurrencyCatalog(options?: {
  activeOnly?: boolean;
  db?: CurrencyCatalogDbLike;
  throwOnError?: boolean;
}): Promise<CurrencyCatalog> {
  const client = options?.db ?? (prisma as unknown as CurrencyCatalogDbLike);
  if (typeof client?.currencyConfig?.findMany !== "function") {
    return resolveDefaultCatalog([]);
  }

  try {
    const rawRows = await client.currencyConfig.findMany({
      orderBy: [{ isBaseCurrency: "desc" }, { code: "asc" }],
    });
    const list = Array.isArray(rawRows) ? rawRows : [];
    const specs = list
      .map(toCurrencySpec)
      .filter((spec) => (options?.activeOnly ? spec.isActive : true));

    return resolveDefaultCatalog(specs);
  } catch (err) {
    if (options?.throwOnError) throw err;
    return resolveDefaultCatalog([]);
  }
}

export async function getActiveCurrencyCatalog(
  dbOrOptions?: CurrencyCatalogDbLike | { db?: CurrencyCatalogDbLike; throwOnError?: boolean }
): Promise<CurrencyCatalog> {
  if (dbOrOptions && ("db" in dbOrOptions || "throwOnError" in dbOrOptions)) {
    return getCurrencyCatalog({
      activeOnly: true,
      db: dbOrOptions.db,
      throwOnError: dbOrOptions.throwOnError,
    });
  }
  return getCurrencyCatalog({ activeOnly: true, db: dbOrOptions as CurrencyCatalogDbLike | undefined });
}

/** Maps a catalog CurrencySpec to the public DTO exposed by `/api/currencies`. */
export function toPublicCurrencyDTO(spec: CurrencySpec): PublicCurrencyDTO {
  const updatedIso =
    spec.fxRateUpdatedAt instanceof Date
      ? spec.fxRateUpdatedAt.toISOString()
      : typeof spec.fxRateUpdatedAt === "string"
        ? spec.fxRateUpdatedAt
        : null;

  return {
    code: spec.code,
    nameAr: spec.nameAr,
    nameEn: spec.nameEn || CURRENCY_METADATA_DEFAULTS[spec.code]?.nameEn || spec.code,
    symbol: spec.symbol,
    symbolEn: spec.symbolEn || CURRENCY_METADATA_DEFAULTS[spec.code]?.symbolEn || spec.code,
    decimals: spec.decimals,
    rate: spec.exchangeRateToUSD,
    isBase: spec.isBaseCurrency,
    isRateLocked: Boolean(spec.isRateLocked),
    fxRateSource: spec.fxRateSource || "SEED",
    fxRateUpdatedAt: updatedIso,
    countries: spec.autoDetectCountries ?? [],
  };
}

/** Converts monetary amounts using a loaded CurrencyCatalog. */
export function convertWithCatalog(
  amount: number,
  fromCurrency: string | null | undefined,
  toCurrency: string | null | undefined,
  catalog: CurrencyCatalog
): number {
  return convertMoney({
    amount,
    fromCurrency,
    toCurrency,
    specs: catalog.rateMap,
    rates: catalog.numericRateMap,
  });
}
