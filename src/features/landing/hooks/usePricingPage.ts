"use client";

import { useMemo, useState } from "react";
import { useTranslation, type Locale } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import type { CurrencyOption } from "@/shared/lib/pricing-calculator";
import { PRICING_PLANS } from "../constants/pricing-plans";
import type { PricingPlan } from "../types/pricing.types";
import { mapLivePlanToPricingPlan } from "../utils/pricing-page-plans.utils";
import { useLiveSubscriptionPlans } from "./useLiveSubscriptionPlans";

function buildCurrencyOptions(
  currencies: ReturnType<typeof useUserCurrency>["currencies"],
  locale: Locale
): CurrencyOption[] {
  return currencies.map((c) => ({
    code: c.code,
    symbol: resolveCurrencySymbol(c, locale),
    symbolEn: c.symbolEn ?? undefined,
    decimals: c.decimals,
    rate: c.exchangeRateToUSD,
    isBase: c.isBaseCurrency,
  }));
}

function buildDisplayPlans(
  livePlans: ReturnType<typeof useLiveSubscriptionPlans>,
  isAr: boolean,
  locale: Locale,
  ctaText: string
): PricingPlan[] {
  if (!livePlans.length) return PRICING_PLANS;
  return livePlans.map((lp) => mapLivePlanToPricingPlan(lp, { isAr, locale, ctaText }));
}

/** State and derived data for the public pricing page. */
export function usePricingPage() {
  const { locale, direction, t } = useTranslation();
  const isAr = locale === "ar";
  const { activeCurrency, currencies } = useUserCurrency();
  const [isYearly, setIsYearly] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const livePlans = useLiveSubscriptionPlans();

  const currencyOptions = useMemo(() => buildCurrencyOptions(currencies, locale), [currencies, locale]);
  const activeSymbol = resolveCurrencySymbol(activeCurrency, locale);
  const ctaText = t("pricingPage.card.choosePlanBtn");
  const displayPlans = useMemo(
    () => buildDisplayPlans(livePlans, isAr, locale, ctaText),
    [livePlans, isAr, locale, ctaText]
  );

  return {
    direction,
    isYearly,
    setIsYearly,
    selectedPlan,
    setSelectedPlan,
    activeCurrency,
    livePlans,
    currencyOptions,
    activeSymbol,
    displayPlans,
  };
}
