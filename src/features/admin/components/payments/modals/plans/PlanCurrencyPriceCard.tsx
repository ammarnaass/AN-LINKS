"use client";

import React from "react";
import { convertMoney } from "@/shared/lib/money";
import type { CurrencyPriceRowState } from "./plan-pricing-matrix.helper";

interface PlanCurrencyPriceCardProps {
  curr: string;
  currObj: { code: string; decimals: number; exchangeRateToUSD: number; symbol: string };
  isAnchor: boolean;
  isAr: boolean;
  isFreePlan: boolean;
  isCustom: boolean;
  rowState?: CurrencyPriceRowState;
  usdMonthly: number;
  usdYearly: number;
  rateMap: Record<string, number>;
  labels: { perMonth: string; perYear: string };
  onPriceChange: (currency: string, cycle: "monthly" | "yearly", val: number) => void;
  onToggleOverride: (currency: string, enabled: boolean) => void;
}

export function PlanCurrencyPriceCard({
  curr,
  currObj,
  isAnchor,
  isAr,
  isFreePlan,
  isCustom,
  rowState,
  usdMonthly,
  usdYearly,
  rateMap,
  labels,
  onPriceChange,
  onToggleOverride,
}: PlanCurrencyPriceCardProps) {
  const step = currObj.decimals === 3 ? "0.001" : currObj.decimals === 0 ? "1" : "0.01";
  const autoMonthly = isFreePlan ? 0 : convertMoney({ amount: usdMonthly, fromCurrency: "USD", toCurrency: curr, rates: rateMap });
  const autoYearly = isFreePlan ? 0 : convertMoney({ amount: usdYearly, fromCurrency: "USD", toCurrency: curr, rates: rateMap });

  return (
    <div className={`p-3 rounded-xl border space-y-2 ${isAnchor ? "bg-primary/5 border-primary/40" : "bg-surface-container border-outline-variant/20"}`}>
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
          <label className="block text-[10px] text-on-surface-variant mb-1">{labels.perMonth}</label>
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
          <label className="block text-[10px] text-on-surface-variant mb-1">{labels.perYear}</label>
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
}
