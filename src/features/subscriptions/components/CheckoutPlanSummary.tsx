"use client";

import React from "react";
import { Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface CheckoutPlanSummaryProps {
  displayPlanTag: string;
  displayPlanName: string;
  displayPlanDesc: string;
  displayPlanFeatures: string[];
  totalWithVat: number;
  currencySymbol: string;
  isYearly: boolean;
}

/** Displays selected subscription plan summary, VAT-inclusive total, and included features. */
export function CheckoutPlanSummary({
  displayPlanTag,
  displayPlanName,
  displayPlanDesc,
  displayPlanFeatures,
  totalWithVat,
  currencySymbol,
  isYearly,
}: CheckoutPlanSummaryProps) {
  const { t } = useTranslation();

  return (
    <div className="lg:col-span-5 rounded-3xl p-6 sm:p-7 bg-surface-container-low border border-outline-variant/30 space-y-5 shadow-md text-start">
      <div>
        <span className="text-xs font-bold text-primary">{displayPlanTag}</span>
        <h2 className="text-2xl font-black text-on-surface mt-1">{displayPlanName}</h2>
        <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">{displayPlanDesc}</p>
      </div>

      <div className="pt-2 pb-4 border-b border-outline-variant/15 space-y-1.5">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-black text-on-surface font-mono">{totalWithVat}</span>
          <span className="text-xs text-on-surface-variant">
            {currencySymbol} / {isYearly ? t("checkout.yearlyPeriod") : t("checkout.monthlyPeriod")}
          </span>
        </div>
        <p className="text-[11px] text-on-surface-variant">{t("checkout.vatDisclosure")}</p>
      </div>

      <ul className="space-y-2 text-xs text-on-surface-variant">
        {displayPlanFeatures.map((feat, idx) => (
          <li key={idx} className="flex items-start gap-2">
            <div className="w-4 h-4 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </div>
            <span className="leading-snug text-on-surface">{feat}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
