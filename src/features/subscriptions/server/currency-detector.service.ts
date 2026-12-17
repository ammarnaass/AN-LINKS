import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import {
  CURRENCY_COOKIE_NAME,
  getAuthenticCountryFromHeaders,
  resolveEffectiveCurrencyAsync,
} from "@/shared/server/currency-preference.server";

export function getCountryFromHeaders(headers?: Headers): string | null {
  return getAuthenticCountryFromHeaders(headers);
}

/**
 * Resolves visitor display currency honoring user/cookie preference first,
 * optional geo auto-detection only if enabled, and otherwise official `isBaseCurrency`.
 */
export async function detectVisitorCurrency(
  headers?: Headers,
  options?: { userId?: string | null; cookieCurrency?: string | null; autoDetect?: boolean }
): Promise<string> {
  const catalog = await getActiveCurrencyCatalog();
  let cookieCurrency = options?.cookieCurrency ?? null;
  if (!cookieCurrency && headers) {
    const cookieHeader = headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${CURRENCY_COOKIE_NAME}=([^;]+)`));
    if (match?.[1]) {
      cookieCurrency = decodeURIComponent(match[1]);
    }
  }
  const resolution = await resolveEffectiveCurrencyAsync({
    catalog,
    userId: options?.userId,
    cookieCurrency,
    headers,
    autoDetectOverride: options?.autoDetect ?? true,
  });
  return resolution.effectiveCurrency;
}
