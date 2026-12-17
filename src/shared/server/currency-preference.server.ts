import { prisma } from "@/shared/db";
import { normalizeCurrencyCode } from "@/shared/lib/money";
import { getPlatformSettingsAsync } from "@/shared/lib/platform-runtime.server";
import type { CurrencyCatalog } from "./currency-catalog.server";

export const CURRENCY_COOKIE_NAME = "anlinks_currency";

/** Extracts an authentic CDN/proxy country header without fabricating a fallback country. */
export function getAuthenticCountryFromHeaders(headers?: Headers): string | null {
  if (!headers) return null;
  const country =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    null;
  const clean = country ? country.toUpperCase().trim() : "";
  if (!clean || clean === "XX" || clean === "T1") return null;
  return clean;
}

export async function readUserPreferredCurrency(userId?: string | null): Promise<string | null> {
  if (!userId || typeof prisma.user?.findUnique !== "function") return null;
  try {
    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferredCurrency: true },
    });
    return row?.preferredCurrency ? normalizeCurrencyCode(row.preferredCurrency) : null;
  } catch {
    return null;
  }
}

/** Saves an explicit display currency code onto a signed-in user's account. */
export async function persistUserPreferredCurrency(userId: string, currencyCode: string): Promise<void> {
  if (!userId || typeof prisma.user?.update !== "function") return;
  await prisma.user
    .update({
      where: { id: userId },
      data: { preferredCurrency: normalizeCurrencyCode(currencyCode) },
    })
    .catch(() => {});
}

export interface EffectiveCurrencyResolution {
  effectiveCurrency: string;
  baseCurrency: string;
  suggestedCurrency: string | null;
  source: "user" | "cookie" | "geo" | "base";
}

/**
 * Resolves the active display/default currency with strict precedence:
 * 1. Authenticated user's explicit preferredCurrency (must be active in catalog)
 * 2. Explicit visitor HTTP cookie `anlinks_currency` (must be active in catalog)
 * 3. Real CDN country match ONLY when `autoDetectVisitorCurrency` is enabled
 * 4. Authoritative official `catalog.baseCurrency`
 */
export function resolveEffectiveRequestCurrency(params: {
  catalog: CurrencyCatalog;
  userPreferredCurrency?: string | null;
  cookieCurrency?: string | null;
  headers?: Headers;
  explicitCountry?: string | null;
  autoDetectVisitorCurrency?: boolean;
}): EffectiveCurrencyResolution {
  const {
    catalog,
    userPreferredCurrency,
    cookieCurrency,
    headers,
    explicitCountry,
    autoDetectVisitorCurrency = false,
  } = params;

  const isActiveCode = (code?: string | null): code is string => {
    if (!code || !code.trim()) return false;
    const upper = normalizeCurrencyCode(code);
    return catalog.currencies.some((c) => c.code === upper && c.isActive);
  };

  const country =
    (explicitCountry && explicitCountry.trim().toUpperCase()) ||
    getAuthenticCountryFromHeaders(headers);
  const geoMatched =
    country && catalog.currencies.length > 0
      ? catalog.currencies.find((c) =>
          (c.autoDetectCountries ?? []).some((geo) => geo.toUpperCase() === country)
        )?.code ?? null
      : null;

  const suggestedCurrency =
    geoMatched && geoMatched !== catalog.baseCurrency ? geoMatched : null;

  if (isActiveCode(userPreferredCurrency)) {
    return {
      effectiveCurrency: normalizeCurrencyCode(userPreferredCurrency),
      baseCurrency: catalog.baseCurrency,
      suggestedCurrency,
      source: "user",
    };
  }

  if (isActiveCode(cookieCurrency)) {
    return {
      effectiveCurrency: normalizeCurrencyCode(cookieCurrency),
      baseCurrency: catalog.baseCurrency,
      suggestedCurrency,
      source: "cookie",
    };
  }

  if (autoDetectVisitorCurrency && geoMatched && isActiveCode(geoMatched)) {
    return {
      effectiveCurrency: geoMatched,
      baseCurrency: catalog.baseCurrency,
      suggestedCurrency: null,
      source: "geo",
    };
  }

  return {
    effectiveCurrency: catalog.baseCurrency,
    baseCurrency: catalog.baseCurrency,
    suggestedCurrency,
    source: "base",
  };
}

/** Async convenience wrapper loading platform opt-in flag cleanly. */
export async function resolveEffectiveCurrencyAsync(params: {
  catalog: CurrencyCatalog;
  userId?: string | null;
  cookieCurrency?: string | null;
  headers?: Headers;
  explicitCountry?: string | null;
  autoDetectOverride?: boolean;
}): Promise<EffectiveCurrencyResolution> {
  const [settings, userPref] = await Promise.all([
    typeof params.autoDetectOverride === "boolean"
      ? Promise.resolve({ autoDetectVisitorCurrency: params.autoDetectOverride })
      : getPlatformSettingsAsync(),
    readUserPreferredCurrency(params.userId),
  ]);
  return resolveEffectiveRequestCurrency({
    catalog: params.catalog,
    userPreferredCurrency: userPref,
    cookieCurrency: params.cookieCurrency,
    headers: params.headers,
    explicitCountry: params.explicitCountry,
    autoDetectVisitorCurrency: Boolean(settings.autoDetectVisitorCurrency),
  });
}
