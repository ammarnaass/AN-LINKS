"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

/** Billing cycle monthly/yearly switcher with annual savings badge. */
export function CheckoutBillingCycleToggle({
  isYearly,
  onSelectYearly,
  monthlySubtotal,
  yearlyMonthlyEquiv,
  currencySymbol,
}: {
  isYearly: boolean;
  onSelectYearly: (yearly: boolean) => void;
  monthlySubtotal: number;
  yearlyMonthlyEquiv: number;
  currencySymbol: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="p-1 rounded-2xl bg-surface-container-high flex gap-1">
      <button
        type="button"
        onClick={() => onSelectYearly(false)}
        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          !isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        {t("checkout.monthlyBtn")} ({monthlySubtotal} {currencySymbol})
      </button>
      <button
        type="button"
        onClick={() => onSelectYearly(true)}
        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
          isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        <span>
          {t("checkout.yearlyBtn")} ({yearlyMonthlyEquiv} {currencySymbol})
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/20 text-primary font-black">
          {t("checkout.saveBadge")}
        </span>
      </button>
    </div>
  );
}
