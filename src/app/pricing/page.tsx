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
} from "@/features/landing";
import { useTranslation } from "@/shared/i18n";
import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import { LiveSubscriptionPlan } from "@/features/subscriptions/utils/pricing-calculator";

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
    setActiveCurrency((prev) =>
      prev.code === "SAR" || prev.code === "USD"
        ? { code: isAr ? "SAR" : "USD", symbol: isAr ? "ر.س" : "$" }
        : prev
    );
  }, [isAr]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetch("/api/subscriptions/plans")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success) return;
        if (Array.isArray(json.plans)) setLivePlans(json.plans);
        if (json.currency?.code) {
          setActiveCurrency({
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

  const displayPlans = useMemo(() => {
    if (!livePlans.length) return PRICING_PLANS;
    return livePlans.map((lp): PricingPlan => {
      const staticMatch = PRICING_PLANS.find((p) => p.id === lp.slug);
      if (staticMatch) return staticMatch;
      return {
        id: lp.slug,
        name: (isAr ? lp.nameAr : lp.nameEn) || lp.nameAr || lp.slug,
        tag: localizePlanBadge(lp.badgeAr, locale),
        priceMonthly: lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "MONTHLY")?.amount ?? 0,
        priceYearly: Math.round((lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "YEARLY")?.amount ?? 0) / 12),
        prices: lp.prices,
        description: isAr ? (lp.descriptionAr || "") : "",
        features: [],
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
                  currencySymbol={activeCurrency.symbol}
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
