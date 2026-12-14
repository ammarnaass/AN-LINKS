"use client";

import React from "react";
import type { LandingPricingTier } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { formatTierPrice } from "../utils/pricing-banner-helper";
import { PricingTierButton } from "./PricingTierButton";

export { BillingToggle } from "./BillingToggle";

export function PricingTierCard({
  tier,
  isYearly,
  currencySymbol,
  yearlyTotal,
}: {
  tier: LandingPricingTier;
  isYearly: boolean;
  currencySymbol: string;
  yearlyTotal?: number;
}) {
  const { locale } = useTranslation();
  const price = isYearly ? tier.priceYearlyMonthlyEquiv : tier.priceMonthly;
  const period = isYearly ? tier.periodYearly : tier.periodMonthly;
  const isPrefixSymbol = currencySymbol === "$";
  const suffix = ({ ar: "/ شهر", en: "/mo", fr: "/mois" } as const)[locale];
  const displayPrice =
    tier.priceMonthly === 0 ? formatTierPrice(0, currencySymbol, isPrefixSymbol) : formatTierPrice(price, currencySymbol, isPrefixSymbol);
  const annualNote =
    isYearly && tier.priceMonthly > 0 && yearlyTotal !== undefined
      ? `${formatTierPrice(yearlyTotal, currencySymbol, isPrefixSymbol)} / ${({ ar: "سنوياً", en: "yr", fr: "an" } as const)[locale]}`
      : null;

  return (
    <div
      className={`flex flex-col justify-between p-7 rounded-xl shadow-md border ${
        tier.isPopular
          ? "bg-surface-container border-primary/50 shadow-[0_0_40px_rgba(16,185,129,0.25)] relative xl:-translate-y-2"
          : "bg-surface-container-lowest border-white/5"
      }`}
    >
      {tier.popularBadge && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold shadow-md whitespace-nowrap">
          {tier.popularBadge}
        </div>
      )}

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h3 className="text-lg font-bold text-on-surface">{tier.name}</h3>
          <p className="text-xs text-on-surface-variant min-h-[32px]">{tier.subtitle}</p>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className={`text-3xl font-bold font-mono ${tier.isPopular ? "text-primary" : "text-on-surface"}`}>
              {displayPrice}
            </span>
            <span className="text-xs text-on-surface-variant">{tier.priceMonthly === 0 ? period : suffix}</span>
          </div>
          {annualNote && <span className="text-[11px] font-semibold text-primary">{annualNote}</span>}
        </div>
        <div className="flex flex-col gap-3 pt-3">
          {tier.features.map((feat, i) => (
            <div key={i} className={`flex items-start gap-2.5 text-xs ${feat.included ? "text-on-surface" : "text-outline"}`}>
              <span className={`material-symbols-outlined text-[18px] shrink-0 ${feat.included ? "text-primary" : "text-outline"}`}>
                {feat.included ? "check_circle" : "block"}
              </span>
              <span className={feat.bold ? "font-bold text-primary" : ""}>{feat.text}</span>
            </div>
          ))}
        </div>
      </div>

      <PricingTierButton tier={tier} isYearly={isYearly} />
    </div>
  );
}
