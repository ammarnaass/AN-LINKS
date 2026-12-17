"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  LandingHeader,
  PricingHeader,
  PricingCard,
  PricingComparisonTable,
  PricingFaq,
  LandingFooter,
  SubscriptionCheckoutModal,
  PRICING_PLANS,
  PricingPlan,
  fetchPublicSubscriptionPlans,
} from "@/features/landing";
import { getDictionary, useTranslation } from "@/shared/i18n";
import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { CurrencyOption, LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";

interface LivePlanWithMeta extends LiveSubscriptionPlan {
  descriptionAr?: string | null;
  badgeAr?: string | null;
}

export default function PricingPage() {
  const { locale, direction, t } = useTranslation();
  const isAr = locale === "ar";
  const { activeCurrency, currencies } = useUserCurrency();
  const [isYearly, setIsYearly] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [livePlans, setLivePlans] = useState<LivePlanWithMeta[]>([]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data: json }) => {
        if (!active || !ok || !json?.success) return;
        if (Array.isArray(json.plans)) setLivePlans(json.plans as LivePlanWithMeta[]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
  const activeSymbol = resolveCurrencySymbol(activeCurrency, locale);

  const displayPlans = useMemo(() => {
    if (!livePlans.length) return PRICING_PLANS;
    const dictPlans = getDictionary(locale).pricingPage.plans as Record<
      string,
      { name?: string; tag?: string; description?: string; features?: string[] }
    >;
    return livePlans.map((lp): PricingPlan => {
      const staticMatch = PRICING_PLANS.find((p) => p.id === lp.slug);
      if (staticMatch) return staticMatch;
      const localized = locale === "ar" ? null : dictPlans[lp.slug];
      return {
        id: lp.slug,
        name: localized?.name || (isAr ? lp.nameAr : lp.nameEn) || lp.nameAr || lp.slug,
        tag: localized?.tag || localizePlanBadge(lp.badgeAr, locale),
        priceMonthly: lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "MONTHLY")?.amount ?? 0,
        priceYearly: Math.round((lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "YEARLY")?.amount ?? 0) / 12),
        prices: lp.prices,
        description: localized?.description || (isAr ? (lp.descriptionAr || "") : ""),
        features: localized?.features || [],
        ctaText: t("pricingPage.card.choosePlanBtn"),
        ctaLink: `/register?plan=${lp.slug}`,
      };
    });
  }, [livePlans, isAr, locale, t]);

  return (
    <div
      className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container"
      dir={direction}
    >
      <LandingHeader />

      <main className="flex-1 pt-12 pb-20">
        <PricingHeader isYearly={isYearly} onToggleYearly={setIsYearly} />

        {/* Pricing Tiers Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
            {displayPlans.map((plan) => {
              const liveMatch = livePlans.find((lp) => lp.slug === plan.id);
              return (
                <PricingCard
                  key={plan.id}
                  plan={plan}
                  isYearly={isYearly}
                  onSelectPlan={setSelectedPlan}
                  currencyCode={activeCurrency.code}
                  currencySymbol={activeSymbol}
                  livePrices={liveMatch?.prices}
                  currencies={currencyOptions}
                />
              );
            })}
          </div>
        </section>

        {/* Comparison Table */}
        <PricingComparisonTable />

        {/* FAQ Accordion */}
        <PricingFaq />
      </main>

      <LandingFooter />

      <SubscriptionCheckoutModal
        isOpen={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        plan={selectedPlan}
        initialBilling={isYearly}
        livePlans={livePlans}
        initialCurrencyCode={activeCurrency.code}
      />
    </div>
  );
}
