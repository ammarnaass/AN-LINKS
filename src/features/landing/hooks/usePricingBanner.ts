"use client";

import { useEffect, useMemo, useState } from "react";
import { Locale } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import type { CurrencyOption } from "@/shared/lib/pricing-calculator";
import { LandingPricingTier } from "../types/landing.types";
import {
  LivePlanCatalogItem,
  mergeLiveBannerTiers,
} from "../utils/pricing-banner-helper";
import { fetchPublicSubscriptionPlans } from "../services/landing.client";

/** Fetches live public pricing plans and merges them with localized static tiers and active currency. */
export function usePricingBanner(locale: Locale, staticTiers: LandingPricingTier[]) {
  const { activeCurrency, currencies } = useUserCurrency();
  const [isYearly, setIsYearly] = useState(false);
  const [livePlans, setLivePlans] = useState<LivePlanCatalogItem[]>([]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data }) => {
        if (!active || !ok || !data?.success) return;
        const json = data as {
          success?: boolean;
          plans?: LivePlanCatalogItem[];
        };
        if (Array.isArray(json.plans)) setLivePlans(json.plans);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const effectiveCurrency = useMemo(
    () => ({
      code: activeCurrency.code,
      symbol: resolveCurrencySymbol(activeCurrency, locale),
    }),
    [activeCurrency, locale]
  );

  const currencyOptions = useMemo<CurrencyOption[]>(
    () =>
      currencies.map((c) => ({
        code: c.code,
        symbol: resolveCurrencySymbol(c, locale),
        symbolEn: c.symbolEn ?? undefined,
        decimals: c.decimals,
        rate: c.exchangeRateToUSD,
        isBase: c.isBaseCurrency,
      })),
    [currencies, locale]
  );

  const resolvedTiers = useMemo(
    () =>
      mergeLiveBannerTiers({
        livePlans,
        staticTiers,
        currencyCode: effectiveCurrency.code,
        currencySymbol: effectiveCurrency.symbol,
        currencies: currencyOptions,
        locale,
      }),
    [livePlans, staticTiers, effectiveCurrency.code, effectiveCurrency.symbol, currencyOptions, locale]
  );

  return {
    isYearly,
    toggleYearly: () => setIsYearly((prev) => !prev),
    effectiveCurrency,
    resolvedTiers,
  };
}
