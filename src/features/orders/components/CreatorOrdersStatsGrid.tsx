"use client";

import React from "react";
import { DollarSign, TrendingUp, Sparkles } from "lucide-react";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { CreatorOrdersStatsDTO } from "../types/orders.types";

export function CreatorOrdersStatsGrid({
  stats,
  t,
}: {
  stats: CreatorOrdersStatsDTO;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const { activeCurrency } = useUserCurrency();
  const displayCurrency = stats.primaryCurrency || activeCurrency.code;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
          <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-emerald-500" /> {t("store.grossRevenue")}
          </span>
          <p className="text-xl font-black font-mono text-emerald-500">{stats.grossRevenue} {displayCurrency}</p>
        </div>
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
          <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-primary" /> {t("store.netRevenue")}
          </span>
          <p className="text-xl font-black font-mono text-primary">{stats.netRevenue} {displayCurrency}</p>
        </div>
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
          <span className="text-[11px] text-on-surface-variant">{t("store.aov")}</span>
          <p className="text-xl font-black font-mono text-on-surface">{stats.averageOrderValue} {displayCurrency}</p>
        </div>
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
          <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> {t("store.bumpSales")}
          </span>
          <p className="text-xl font-black font-mono text-amber-500">{stats.bumpOrdersCount}</p>
        </div>
      </div>

      {stats.currencyTotals && stats.currencyTotals.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
          <span>{t("store.currencyBreakdown")}</span>
          {stats.currencyTotals.map((bucket) => (
            <span key={bucket.currency} className="px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant/30 font-mono font-semibold text-on-surface">
              {bucket.net} {bucket.currency} ({t("store.ordersCountShort", { count: bucket.count })})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
