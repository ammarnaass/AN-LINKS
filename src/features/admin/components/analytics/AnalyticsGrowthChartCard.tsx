"use client";

import React from "react";
import { AppCard, AppBadge } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import type { AdminAnalyticsData } from "../../types/admin.types";
import type { AnalyticsChartGeometry } from "../../utils/analytics-chart.helpers";
import { AnalyticsGrowthChart } from "./AnalyticsGrowthChart";

export interface AnalyticsGrowthChartCardProps {
  chartData: AdminAnalyticsData["chartData"];
  chart: AnalyticsChartGeometry;
}

export function AnalyticsGrowthChartCard({ chartData, chart }: AnalyticsGrowthChartCardProps) {
  const { t } = useTranslation();
  return (
    <AppCard className="p-6 bg-surface-container-low border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("admin.analytics.growthChartTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("admin.analytics.growthChartSubtitle")}</p>
        </div>
        <AppBadge variant="live" dot size="sm">{t("admin.analytics.liveUpdate")}</AppBadge>
      </div>

      <AnalyticsGrowthChart chart={chart} />

      <div className="flex justify-between text-[11px] text-on-surface-variant pt-2 border-t border-outline-variant/20 font-mono">
        <span>{chartData[0]?.date}</span>
        <span>{chartData[Math.floor(chartData.length / 2)]?.date}</span>
        <span>{chartData[chartData.length - 1]?.date}</span>
      </div>
    </AppCard>
  );
}
