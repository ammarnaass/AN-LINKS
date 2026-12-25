"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { TrendingUp, DollarSign } from "lucide-react";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";

export interface AnalyticsMrrCardProps {
  mrr: number;
  mrrGrowthRate: number | null;
  intlLocale: string;
  currencyDisplay: string;
}

export function AnalyticsMrrCard({
  mrr,
  mrrGrowthRate,
  intlLocale,
  currencyDisplay,
}: AnalyticsMrrCardProps) {
  const { t } = useTranslation();
  return (
    <AnalyticsKpiCard
      className="p-5 border-primary/40 bg-surface-container-low"
      title={t("admin.analytics.mrrTitle")}
      icon={<DollarSign className="w-4 h-4" />}
      iconToneClassName="bg-primary/10 text-primary"
    >
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-black text-on-surface">{mrr.toLocaleString(intlLocale)}</span>
        <span className="text-xs text-on-surface-variant font-bold">{currencyDisplay}</span>
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-primary font-bold">
        <TrendingUp className="w-3 h-3" />
        {mrrGrowthRate !== null ? (
          <>
            <span dir="ltr">
              {mrrGrowthRate >= 0 ? `+${mrrGrowthRate}%` : `${mrrGrowthRate}%`}
            </span>
            <span className="text-on-surface-variant ms-1">{t("admin.analytics.comparedToLastMonth")}</span>
          </>
        ) : (
          <span className="text-on-surface-variant">
            — {t("admin.analytics.noGrowthBaseline")}
          </span>
        )}
      </div>
    </AnalyticsKpiCard>
  );
}
