import {
  BASELINE_RATES_TO_USD,
  FALLBACK_RATES_TO_USD,
  roundMoney,
} from "@/shared/lib/money";
import {
  fetchLiveExchangeRatesFromProvider,
  syncLiveExchangeRates,
  type LiveForexFetchResult,
} from "@/shared/server/currency-catalog.server";

export { BASELINE_RATES_TO_USD, FALLBACK_RATES_TO_USD };
export type { LiveForexFetchResult };

/** Fetches live forex rates from upstream (`cache: "no-store"`), throwing on outage. */
export async function fetchLiveForexRates(): Promise<LiveForexFetchResult> {
  return fetchLiveExchangeRatesFromProvider();
}

/** Synchronizes unlocked exchange rates from upstream; never writes static fallbacks. */
export async function syncAllCurrencyRates(
  adminId: string,
  options?: { force?: boolean }
) {
  return syncLiveExchangeRates(adminId, options);
}

/** Converts a USD amount to a target rate using single-step HALF_UP rounding. */
export function convertUSDAmount(
  usdAmount: number,
  rateToUSD: number,
  symbol: string,
  decimals = 2
): { amount: number; formatted: string } {
  const safeRate = rateToUSD > 0 ? rateToUSD : 1;
  const converted = roundMoney(usdAmount * safeRate, undefined, decimals);
  return {
    amount: converted,
    formatted: `${converted.toFixed(decimals)} ${symbol}`,
  };
}
