"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { AdminCurrencyItem } from "../../../../types/admin.types";
import { PlanCurrencyPriceCard } from "./PlanCurrencyPriceCard";
import { FALLBACK_CURRENCY_LIST, type PricesMatrixState } from "./plan-pricing-matrix.helper";

export {
  DEFAULT_PLAN_PRICES,
  extractPlanPrices,
  formatPricesState,
  type CurrencyPriceRowState,
  type PricesMatrixState,
} from "./plan-pricing-matrix.helper";

export interface PlanPricingMatrixProps {
  pricesState: PricesMatrixState;
  currencies?: AdminCurrencyItem[];
  isFreePlan?: boolean;
  onPriceChange: (currency: string, cycle: "monthly" | "yearly", val: number) => void;
  onToggleOverride: (currency: string, enabled: boolean) => void;
}

export function PlanPricingMatrix({
  pricesState,
  currencies = [],
  isFreePlan = false,
  onPriceChange,
  onToggleOverride,
}: PlanPricingMatrixProps) {
  const { t, locale } = useTranslation();
  const isAr = locale === "ar";

  const activeList = (currencies.length > 0
    ? currencies.filter((c) => c.isActive)
    : FALLBACK_CURRENCY_LIST
  ).sort((a, b) => (a.code === "USD" ? -1 : b.code === "USD" ? 1 : a.code.localeCompare(b.code)));

  const rateMap: Record<string, number> = { USD: 1 };
  for (const c of activeList) {
    if (c.exchangeRateToUSD > 0) rateMap[c.code.toUpperCase()] = c.exchangeRateToUSD;
  }

  const usdMonthly = pricesState.USD?.monthly ?? 0;
  const usdYearly = pricesState.USD?.yearly ?? 0;

  return (
    <div className="pt-2 border-t border-outline-variant/20 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.financials.plans.pricingMatrixTitle")}</h4>
        <span className="text-[11px] text-on-surface-variant">
          {isAr
            ? "USD هي العملة المرجعية الإلزامية، وبقية العملات تُحوّل تلقائياً ما لم يُثبّت سعر مخصص."
            : "USD is the required anchor price; other currencies auto-convert via FX unless overridden."}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {activeList.map((currObj) => {
          const curr = currObj.code.toUpperCase();
          const isAnchor = curr === "USD";
          const rowState = pricesState[curr];
          const isCustom = isAnchor || Boolean(rowState?.overrideEnabled);

          return (
            <PlanCurrencyPriceCard
              key={curr}
              curr={curr}
              currObj={currObj}
              isAnchor={isAnchor}
              isAr={isAr}
              isFreePlan={isFreePlan}
              isCustom={isCustom}
              rowState={rowState}
              usdMonthly={usdMonthly}
              usdYearly={usdYearly}
              rateMap={rateMap}
              labels={{
                perMonth: t("admin.financials.plans.perMonth"),
                perYear: t("admin.financials.plans.perYear"),
              }}
              onPriceChange={onPriceChange}
              onToggleOverride={onToggleOverride}
            />
          );
        })}
      </div>
    </div>
  );
}

export default PlanPricingMatrix;
