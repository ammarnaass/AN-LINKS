"use client";

import React from "react";
import type { AdminAnalyticsData } from "../../types/admin.types";
import { AnalyticsMrrCard } from "./AnalyticsMrrCard";
import { AnalyticsTotalUsersCard } from "./AnalyticsTotalUsersCard";
import { AnalyticsProSubscribersCard } from "./AnalyticsProSubscribersCard";
import { AnalyticsViewsCard } from "./AnalyticsViewsCard";

export interface AnalyticsKpiCardsProps {
  data: AdminAnalyticsData;
  intlLocale: string;
  currencyDisplay: string;
}

export function AnalyticsKpiCards({ data, intlLocale, currencyDisplay }: AnalyticsKpiCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <AnalyticsMrrCard
        mrr={data.mrr}
        mrrGrowthRate={data.mrrGrowthRate}
        intlLocale={intlLocale}
        currencyDisplay={currencyDisplay}
      />
      <AnalyticsTotalUsersCard totalUsers={data.totalUsers} activeUsers={data.activeUsers} />
      <AnalyticsProSubscribersCard proSubscribersCount={data.proSubscribersCount} />
      <AnalyticsViewsCard
        totalPlatformViews={data.totalPlatformViews}
        totalPlatformClicks={data.totalPlatformClicks}
        intlLocale={intlLocale}
      />
    </div>
  );
}
