import { prisma } from "@/shared/db";
import { convertMoney } from "@/shared/lib/money";
import type { CurrencyCatalogDbLike } from "./currency-catalog.types";
import {
  type CurrencyCatalog,
  resolveDefaultCatalog,
  toCurrencySpec,
  toPublicCurrencyDTO,
} from "./currency-catalog.mappers";

export type { CurrencyCatalogDbLike, CurrencyConfigRowLike } from "./currency-catalog.types";
export type { CurrencyCatalog };
export { toPublicCurrencyDTO };
export {
  fetchLiveExchangeRatesFromProvider,
  syncLiveExchangeRates,
  type LiveForexFetchResult,
  type SkippedCurrencySyncItem,
  type SyncLiveExchangeRatesResult,
} from "./currency-sync.server";

/** Request-scoped currency catalog loader accepting optional `db` for transactional and mock safety. */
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
