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
import { LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";

interface LivePlanWithMeta extends LiveSubscriptionPlan {
  descriptionAr?: string | null;
  badgeAr?: string | null;
}

export default function PricingPage() {
  const { locale, direction, t } = useTranslation();
  const isAr = locale === "ar";
  const [isYearly, setIsYearly] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [livePlans, setLivePlans] = useState<LivePlanWithMeta[]>([]);
  const [activeCurrency, setActiveCurrency] = useState<{ code: string; symbol: string }>({
    code: isAr ? "SAR" : "USD",
    symbol: isAr ? "ر.س" : "$",
  });

  useEffect(() => {
    setActiveCurrency((prev) => {
      if (prev.code === "SAR") return { code: "SAR", symbol: isAr ? "ر.س" : "SAR" };
      if (prev.code === "USD") return { code: isAr ? "SAR" : "USD", symbol: isAr ? "ر.س" : "$" };
      return prev;
    });
  }, [isAr]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data: json }) => {
        if (!active || !ok || !json?.success) return;
        if (Array.isArray(json.plans)) setLivePlans(json.plans as LivePlanWithMeta[]);
        if (json.currency?.code) {
          const code = String(json.currency.code).toUpperCase();
          setActiveCurrency({
            code,
            symbol: json.currency.symbol || code,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
                  currencySymbol={!isAr && activeCurrency.code === "SAR" ? "SAR" : activeCurrency.symbol}
                  livePrices={liveMatch?.prices}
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
