"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Check, ArrowLeft, ArrowRight, Star } from "lucide-react";
import { PricingPlan } from "../types/pricing.types";
import { calculatePrice } from "../constants/pricing-plans";
import { useCurrentUser } from "@/features/auth";
import { getDictionary, useTranslation } from "@/shared/i18n";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  PlanPriceEntry,
  resolvePlanPriceAmount,
} from "@/features/subscriptions/utils/pricing-calculator";

export interface PricingCardProps {
  plan: PricingPlan;
  isYearly: boolean;
  onSelectPlan?: (plan: PricingPlan) => void;
  currencyCode?: string;
  currencySymbol?: string;
  livePrices?: PlanPriceEntry[];
}

export function PricingCard({
  plan,
  isYearly,
  onSelectPlan,
  currencyCode,
  currencySymbol,
  livePrices,
}: PricingCardProps) {
  const { isAuthenticated } = useCurrentUser();
  const { locale, isRtl, t } = useTranslation();
  const dictPlans = getDictionary(locale).pricingPage.plans as Record<
    string,
    { name: string; tag: string; description: string; ctaText: string; features: string[] }
  >;
  const localizedPlan = locale === "ar" ? null : dictPlans[plan.id];
  const displayName = localizedPlan?.name || plan.name;
  const displayTag = localizedPlan?.tag || plan.tag;
  const displayDesc = localizedPlan?.description || plan.description;
  const displayFeatures = localizedPlan?.features || plan.features;
  const displayCtaGuest = localizedPlan?.ctaText || plan.ctaText;

  const router = useRouter();
  const effectiveCurrency = currencyCode || (locale === "ar" ? "SAR" : "USD");
  const effectiveSymbol =
    currencySymbol || (effectiveCurrency === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : "$");
  const price = calculatePrice(plan, isYearly, effectiveCurrency, livePrices);
  const yearlyTotal = isYearly
    ? resolvePlanPriceAmount({
        planSlug: plan.id,
        prices: livePrices?.length ? livePrices : plan.prices,
        cycle: "YEARLY",
        targetCurrency: effectiveCurrency,
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    : 0;
  const isFree = plan.priceMonthly === 0;
  const CtaArrow = isRtl ? ArrowLeft : ArrowRight;
  const formattedYearly = effectiveSymbol === "$" ? `$${yearlyTotal}` : `${yearlyTotal} ${effectiveSymbol}`;

  const handleCtaClick = (e: React.MouseEvent) => {
    if (isFree) {
      if (isAuthenticated) {
        e.preventDefault();
        router.push("/dashboard");
      }
      return;
    }
    if (isAuthenticated) {
      e.preventDefault();
      if (onSelectPlan) {
        onSelectPlan(plan);
      } else {
        router.push(`/checkout?plan=${plan.id}&billing=${isYearly ? "yearly" : "monthly"}`);
      }
    } else {
      e.preventDefault();
      const checkoutUrl = `/checkout?plan=${plan.id}&billing=${isYearly ? "yearly" : "monthly"}`;
      router.push(`/login?callbackUrl=${encodeURIComponent(checkoutUrl)}`);
    }
  };

  const ctaButtonText = isAuthenticated
    ? isFree
      ? t("pricingPage.card.dashboardBtn")
      : t("pricingPage.card.upgradeBtn")
    : displayCtaGuest;

  return (
    <div
      className={`relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
        plan.isPopular
          ? "bg-surface-container-high/90 border-2 border-primary/50 shadow-2xl shadow-primary/10 ring-1 ring-primary/30"
          : "bg-surface-container/60 border border-outline-variant/25 hover:border-outline-variant/50 shadow-xl"
      }`}
    >
      {plan.isPopular && (
        <div className="absolute -top-3.5 inset-x-0 mx-auto w-fit px-4 py-1 rounded-full bg-primary text-on-primary text-xs font-bold shadow-md flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 fill-current" />
          <span>{t("pricingPage.card.mostPopular")}</span>
        </div>
      )}

      <div className="space-y-5">
        <div>
          <span className="text-xs font-medium text-primary block mb-1">{displayTag}</span>
          <h3 className="text-xl font-bold text-on-surface">{displayName}</h3>
          <p className="text-xs text-on-surface-variant mt-2 leading-relaxed min-h-[40px]">
            {displayDesc}
          </p>
        </div>

        {/* Price Display */}
        <div className="pt-2 pb-4 border-b border-outline-variant/15 space-y-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            {isFree ? (
              <span className="text-3xl sm:text-4xl font-black text-on-surface">
                {t("pricingPage.card.free")}
              </span>
            ) : (
              <>
                <span className="text-3xl sm:text-4xl font-black text-on-surface font-mono">
                  {effectiveSymbol === "$" ? `$${price}` : `${price} ${effectiveSymbol}`}
                </span>
                <span className="text-xs text-on-surface-variant">
                  {t("pricingPage.card.perMonth")}
                </span>
                {isYearly && (
                  <span className="text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded-md font-bold">
                    {t("pricingPage.card.billedYearly", { total: formattedYearly })}
                  </span>
                )}
              </>
            )}
          </div>
          {!isFree && (
            <p className="text-[10px] text-on-surface-variant">{t("pricingPage.card.vatNote")}</p>
          )}
        </div>

        {/* Features Checklist */}
        <ul className="space-y-3 text-xs sm:text-sm text-on-surface-variant">
          {displayFeatures.map((feat, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <div className="w-4 h-4 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </div>
              <span className="leading-snug text-on-surface">{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* CTA Button */}
      <div className="pt-8">
        <button
          type="button"
          onClick={handleCtaClick}
          className={`w-full py-3.5 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
            plan.isPopular
              ? "bg-primary text-on-primary hover:bg-primary-container shadow-[0_0_20px_rgba(78,222,163,0.3)]"
              : "bg-surface-container-highest hover:bg-surface-container-high text-on-surface border border-outline-variant/25"
          }`}
        >
          <span>{ctaButtonText}</span>
          <CtaArrow className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
