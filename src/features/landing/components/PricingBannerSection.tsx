"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PricingBannerSectionProps } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../constants/i18n";
import {
  LivePlanCatalogItem,
  mergeLiveBannerTiers,
} from "../utils/pricing-banner-helper";
import { fetchPublicSubscriptionPlans } from "../services/landing.client";
import { BillingToggle } from "./BillingToggle";
import { PricingTierCard } from "./PricingTierCard";

export function PricingBannerSection(_props: PricingBannerSectionProps) {
  void _props;
  const [isYearly, setIsYearly] = useState(false);
  const [livePlans, setLivePlans] = useState<LivePlanCatalogItem[]>([]);
  const [liveCurrency, setLiveCurrency] = useState<{ code: string; symbol: string } | null>(null);
  const { locale } = useTranslation();
  const content = getLandingContent(locale).pricing;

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
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  const effectiveCurrency = liveCurrency || (locale === "ar" ? { code: "SAR", symbol: "ر.س" } : { code: "USD", symbol: "$" });

  const resolvedTiers = useMemo(
    () =>
      mergeLiveBannerTiers({
        livePlans,
        staticTiers: content.tiers,
        currencyCode: effectiveCurrency.code,
        currencySymbol: effectiveCurrency.symbol,
        locale,
      }),
    [livePlans, content.tiers, effectiveCurrency.code, effectiveCurrency.symbol, locale]
  );

  return (
    <section id="pricing" className="w-full py-24 px-6 lg:px-12 bg-surface-container-low">
      <div className="max-w-7xl mx-auto flex flex-col items-center">
        <div className="flex flex-col items-center text-center gap-3 mb-10">
          <span className="text-xs uppercase tracking-widest text-primary font-bold">{content.tag}</span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-on-surface">{content.title}</h2>
          <p className="text-sm text-on-surface-variant max-w-lg">{content.subtitle}</p>
        </div>

        <BillingToggle isYearly={isYearly} onToggle={() => setIsYearly(!isYearly)} />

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
