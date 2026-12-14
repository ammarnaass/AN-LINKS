"use client";

import React from "react";
import { PricingBannerSectionProps } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../constants/i18n";
import { usePricingBanner } from "../hooks/usePricingBanner";
import { BillingToggle } from "./BillingToggle";
import { PricingTierCard } from "./PricingTierCard";

export function PricingBannerSection(_props: PricingBannerSectionProps) {
  void _props;
  const { locale } = useTranslation();
  const content = getLandingContent(locale).pricing;
  const { isYearly, toggleYearly, effectiveCurrency, resolvedTiers } = usePricingBanner(
    locale,
    content.tiers
  );

  return (
    <section id="pricing" className="w-full py-24 px-6 lg:px-12 bg-surface-container-low">
      <div className="max-w-7xl mx-auto flex flex-col items-center">
        <div className="flex flex-col items-center text-center gap-3 mb-10">
          <span className="text-xs uppercase tracking-widest text-primary font-bold">{content.tag}</span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-on-surface">{content.title}</h2>
          <p className="text-sm text-on-surface-variant max-w-lg">{content.subtitle}</p>
        </div>

        <BillingToggle isYearly={isYearly} onToggle={toggleYearly} />

        <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {resolvedTiers.map(({ tier, yearlyTotal }) => (
            <PricingTierCard
              key={tier.id}
              tier={tier}
              isYearly={isYearly}
              currencySymbol={effectiveCurrency.symbol}
              yearlyTotal={yearlyTotal}
            />
          ))}
        </div>

        <p className="mt-8 text-xs text-on-surface-variant text-center">{content.vatDisclosure}</p>
      </div>
    </section>
  );
}
