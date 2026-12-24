"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { convertMoney } from "@/shared/lib/money";
import type { AdminCurrencyItem, AdminPlanPriceItem } from "../../../../types/admin.types";

export interface CurrencyPriceRowState {
  monthly: number;
  yearly: number;
  overrideEnabled: boolean;
}

export type PricesMatrixState = Record<string, CurrencyPriceRowState>;

export const DEFAULT_PLAN_PRICES: PricesMatrixState = {
  USD: { monthly: 0, yearly: 0, overrideEnabled: true },
};

const FALLBACK_CURRENCY_LIST: Array<{ code: string; decimals: number; exchangeRateToUSD: number; symbol: string }> = [
  { code: "USD", decimals: 2, exchangeRateToUSD: 1, symbol: "$" },
  { code: "SAR", decimals: 2, exchangeRateToUSD: 3.7508, symbol: "ر.س" },
  { code: "AED", decimals: 2, exchangeRateToUSD: 3.6725, symbol: "د.إ" },
  { code: "KWD", decimals: 3, exchangeRateToUSD: 0.3075, symbol: "د.ك" },
  { code: "EGP", decimals: 2, exchangeRateToUSD: 50.25, symbol: "ج.م" },
  { code: "EUR", decimals: 2, exchangeRateToUSD: 0.955, symbol: "€" },
];

export function extractPlanPrices(prices?: AdminPlanPriceItem[]): PricesMatrixState {
  const initial: PricesMatrixState = {
    USD: { monthly: 0, yearly: 0, overrideEnabled: true },
  };
  prices?.forEach((p) => {
    if (p.isActive === false) return;
    const curr = p.currency.toUpperCase();
    if (!initial[curr]) {
      initial[curr] = { monthly: 0, yearly: 0, overrideEnabled: true };
    }
    if (p.billingCycle === "MONTHLY") initial[curr].monthly = p.amount;
    else if (p.billingCycle === "YEARLY") initial[curr].yearly = p.amount;
  });
  return initial;
}

export function formatPricesState(
  pricesState: PricesMatrixState,
  isFreePlan = false
): AdminPlanPriceItem[] {
  const items: AdminPlanPriceItem[] = [];
  for (const [currency, row] of Object.entries(pricesState)) {
    const isAnchor = currency === "USD";
    if (!isAnchor && !row.overrideEnabled) continue;
    const monthly = Number(row.monthly) || 0;
    const yearly = Number(row.yearly) || 0;
    if (!isFreePlan && !isAnchor && monthly <= 0 && yearly <= 0) continue;

    if (isAnchor || isFreePlan || monthly > 0) {
      items.push({ currency, billingCycle: "MONTHLY", amount: isFreePlan ? 0 : monthly, isActive: true });
    }
    if (isAnchor || isFreePlan || yearly > 0) {
      items.push({ currency, billingCycle: "YEARLY", amount: isFreePlan ? 0 : yearly, isActive: true });
    }
  }
  return items;
}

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
          const step = currObj.decimals === 3 ? "0.001" : currObj.decimals === 0 ? "1" : "0.01";
          const autoMonthly = isFreePlan ? 0 : convertMoney({ amount: usdMonthly, fromCurrency: "USD", toCurrency: curr, rates: rateMap });
          const autoYearly = isFreePlan ? 0 : convertMoney({ amount: usdYearly, fromCurrency: "USD", toCurrency: curr, rates: rateMap });

          return (
            <div key={curr} className={`p-3 rounded-xl border space-y-2 ${isAnchor ? "bg-primary/5 border-primary/40" : "bg-surface-container border-outline-variant/20"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-xs text-primary">
                  {curr} {isAnchor ? (isAr ? "(المرجع الرسمي)" : "(Anchor)") : ""}
                </span>
                {!isAnchor && !isFreePlan && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextEnabled = !isCustom;
                      if (nextEnabled && (!rowState || (rowState.monthly === 0 && rowState.yearly === 0))) {
                        onPriceChange(curr, "monthly", autoMonthly);
                        onPriceChange(curr, "yearly", autoYearly);
                      }
                      onToggleOverride(curr, nextEnabled);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                      isCustom
                        ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                        : "bg-surface text-on-surface-variant border border-outline-variant/30"
                    }`}
                  >
                    {isCustom ? (isAr ? "سعر مخصص مثبت" : "Custom Override") : (isAr ? "تحويل تلقائي FX" : "Auto FX")}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-on-surface-variant mb-1">{t("admin.financials.plans.perMonth")}</label>
                  <input
                    type="number"
                    min="0"
                    step={step}
                    disabled={!isCustom || isFreePlan}
                    value={isCustom ? (rowState?.monthly ?? 0) : autoMonthly}
                    onChange={(e) => onPriceChange(curr, "monthly", Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-outline-variant/40 bg-surface text-on-surface text-xs font-mono outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-on-surface-variant mb-1">{t("admin.financials.plans.perYear")}</label>
                  <input
                    type="number"
                    min="0"
                    step={step}
                    disabled={!isCustom || isFreePlan}
                    value={isCustom ? (rowState?.yearly ?? 0) : autoYearly}
                    onChange={(e) => onPriceChange(curr, "yearly", Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-outline-variant/40 bg-surface text-on-surface text-xs font-mono outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default PlanPricingMatrix;
