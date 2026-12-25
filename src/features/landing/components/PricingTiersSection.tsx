"use client";

import React from "react";
import type { CurrencyOption, LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";
import { PricingCard } from "./PricingCard";
import type { PricingPlan } from "../types/pricing.types";

interface PricingTiersSectionProps {
  displayPlans: PricingPlan[];
  livePlans: LiveSubscriptionPlan[];
  isYearly: boolean;
  onSelectPlan: (plan: PricingPlan) => void;
  currencyCode: string;
  currencySymbol: string;
  currencyOptions: CurrencyOption[];
}

export function PricingTiersSection({
  displayPlans,
  livePlans,
  isYearly,
  onSelectPlan,
  currencyCode,
  currencySymbol,
  currencyOptions,
}: PricingTiersSectionProps) {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {displayPlans.map((plan) => {
          const liveMatch = livePlans.find((lp) => lp.slug === plan.id);
          return (
            <PricingCard
              key={plan.id}
              plan={plan}
              isYearly={isYearly}
              onSelectPlan={onSelectPlan}
              currencyCode={currencyCode}
              currencySymbol={currencySymbol}
              livePrices={liveMatch?.prices}
              currencies={currencyOptions}
            />
          );
        })}
      </div>
    </section>
  );
}
