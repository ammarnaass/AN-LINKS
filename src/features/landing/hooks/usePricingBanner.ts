"use client";

import { useEffect, useMemo, useState } from "react";
import { Locale } from "@/shared/i18n";
import { LandingPricingTier } from "../types/landing.types";
import {
  LivePlanCatalogItem,
  mergeLiveBannerTiers,
} from "../utils/pricing-banner-helper";
import { fetchPublicSubscriptionPlans } from "../services/landing.client";

/** Fetches live public pricing plans and merges them with localized static tiers. */
export function usePricingBanner(locale: Locale, staticTiers: LandingPricingTier[]) {
  const [isYearly, setIsYearly] = useState(false);
  const [livePlans, setLivePlans] = useState<LivePlanCatalogItem[]>([]);
  const [liveCurrency, setLiveCurrency] = useState<{ code: string; symbol: string } | null>(null);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data }) => {
        if (!active || !ok || !data?.success) return;
        const json = data as {
          success?: boolean;
          plans?: LivePlanCatalogItem[];
          currency?: { code?: string; symbol?: string };
        };
        if (Array.isArray(json.plans)) setLivePlans(json.plans);
        if (json.currency?.code) {
          setLiveCurrency({
            code: String(json.currency.code).toUpperCase(),
            symbol: json.currency.symbol || String(json.currency.code),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const effectiveCurrency = liveCurrency || (locale === "ar" ? { code: "SAR", symbol: "ر.س" } : { code: "USD", symbol: "$" });

  const resolvedTiers = useMemo(
    () =>
      mergeLiveBannerTiers({
        livePlans,
        staticTiers,
        currencyCode: effectiveCurrency.code,
        currencySymbol: effectiveCurrency.symbol,
        locale,
      }),
    [livePlans, staticTiers, effectiveCurrency.code, effectiveCurrency.symbol, locale]
  );

  return {
    isYearly,
    toggleYearly: () => setIsYearly((prev) => !prev),
    effectiveCurrency,
    resolvedTiers,
  };
}
