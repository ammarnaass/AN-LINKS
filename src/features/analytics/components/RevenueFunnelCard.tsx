"use client";

import React from "react";
import { DollarSign, TrendingUp, ShoppingBag, Compass } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { CreatorRevenueFunnel } from "../types/analytics.types";

interface RevenueFunnelCardProps {
  funnel?: Partial<CreatorRevenueFunnel> & {
    currency?: string;
    totalViews?: number;
    totalClicks?: number;
  };
}

export function RevenueFunnelCard({ funnel }: RevenueFunnelCardProps) {
  const { t, locale, direction } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  if (!funnel) return null;

  const curr = funnel.primaryCurrency || funnel.currency || activeCurrency.code;
  const grossRevenue = funnel.grossRevenue ?? 0;
  const netRevenue = funnel.netRevenue ?? 0;
  const paidOrdersCount = funnel.paidOrdersCount ?? 0;
  const conversionRatePct = funnel.conversionRatePct ?? 0;
  const utmBreakdown = funnel.utmBreakdown ?? [];

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5 text-start" dir={direction}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("analytics.funnelTitle")}</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">{t("analytics.funnelSubtitle")}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
          {t("analytics.conversionPct", { pct: conversionRatePct })}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>{t("analytics.grossSales")}</span>
            <DollarSign className="w-4 h-4 text-primary" />
          </div>
          <p className="text-xl font-bold text-on-surface mt-1.5">
            {grossRevenue.toFixed(2)} {curr}
          </p>
        </div>

        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>{t("analytics.netProfit")}</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-emerald-400 mt-1.5">
            {netRevenue.toFixed(2)} {curr}
          </p>
        </div>

        <div className="rounded-xl bg-surface p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>{t("analytics.paidOrders")}</span>
            <ShoppingBag className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-bold text-on-surface mt-1.5">
            {paidOrdersCount.toLocaleString(toIntlLocale(locale))}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
          <Compass className="w-3.5 h-3.5 text-primary" />
          <span>{t("analytics.utmSalesTitle")}</span>
        </div>
        {utmBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-2">{t("analytics.utmSalesEmpty")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {utmBreakdown.map((item) => (
              <div
                key={item.source}
                className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5 border border-outline-variant/20 text-xs"
              >
                <span className="font-semibold text-on-surface" dir="ltr">
                  {item.source}
                </span>
                <span className="text-emerald-400 font-bold">
                  {item.revenue.toFixed(2)} {curr} ({item.orders})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
