"use client";

import React, { useEffect, useState } from "react";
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
import { LiveSubscriptionPlan } from "@/features/subscriptions/utils/pricing-calculator";

export default function PricingPage() {
  const { locale, direction } = useTranslation();
  const isAr = locale === "ar";
  const [isYearly, setIsYearly] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [livePlans, setLivePlans] = useState<LiveSubscriptionPlan[]>([]);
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

  return (
    <div
      className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container"
      dir={direction}
    >
      <LandingHeader />

      <main className="flex-1 pt-12 pb-20">
        <PricingHeader isYearly={isYearly} onToggleYearly={setIsYearly} />

        {/* 3 Pricing Tiers Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
            {PRICING_PLANS.map((plan) => {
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
