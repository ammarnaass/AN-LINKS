"use client";

import React from "react";
import { AdminAnalyticsData } from "../types/admin.types";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { buildAnalyticsChartGeometry } from "../utils/analytics-chart.helpers";
import { AnalyticsDemoNoticeBar } from "./analytics/AnalyticsDemoNoticeBar";
import { AnalyticsKpiCards } from "./analytics/AnalyticsKpiCards";
import { AnalyticsGrowthChartCard } from "./analytics/AnalyticsGrowthChartCard";
import { AnalyticsTopCreatorsCard } from "./analytics/AnalyticsTopCreatorsCard";

export function AdminAnalyticsTab({
  data,
  includeDemoData = false,
  onToggleIncludeDemoData,
}: {
  data: AdminAnalyticsData;
  includeDemoData?: boolean;
  onToggleIncludeDemoData?: (next: boolean) => void;
}) {
  const { t, locale, direction } = useTranslation();
  const { baseCurrency, currencies } = useUserCurrency();
  const intlLocale = toIntlLocale(locale);
  const reportingCurrency = data.reportingCurrency || baseCurrency.code || "USD";
  const matchedSpec = currencies.find((c) => c.code === reportingCurrency);
  const currencyDisplay =
    reportingCurrency === "SAR"
      ? t("admin.analytics.currencySar")
      : matchedSpec
        ? resolveCurrencySymbol(matchedSpec, locale)
        : reportingCurrency;
  const chart = buildAnalyticsChartGeometry(data.chartData);

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      <AnalyticsDemoNoticeBar
        includeDemoData={includeDemoData}
        onToggleIncludeDemoData={onToggleIncludeDemoData}
      />
      <AnalyticsKpiCards data={data} intlLocale={intlLocale} currencyDisplay={currencyDisplay} />
      <AnalyticsGrowthChartCard chartData={data.chartData} chart={chart} />
      <AnalyticsTopCreatorsCard
        creators={data.topCreators}
        intlLocale={intlLocale}
        currencyDisplay={currencyDisplay}
      />
    </div>
  );
}
