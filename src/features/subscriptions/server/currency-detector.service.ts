import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";

export function getCountryFromHeaders(headers?: Headers): string | null {
  if (!headers) return null;
  const country =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    null;
  return country ? country.toUpperCase().trim() : null;
}

/**
 * Resolves visitor display currency from geo headers and active DB CurrencyConfig rows,
 * falling back strictly to the platform's official `isBaseCurrency` ("SAR" when unset).
 */
export async function detectVisitorCurrency(headers?: Headers): Promise<string> {
  const country = getCountryFromHeaders(headers);
  const catalog = await getActiveCurrencyCatalog();

  if (country && catalog.currencies.length > 0) {
    const matched = catalog.currencies.find((c) =>
      (c.autoDetectCountries ?? []).some((geo) => geo.toUpperCase() === country)
    );
    if (matched) return matched.code;
  }

  return catalog.baseCurrency || "SAR";
}
