"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { Eye, MousePointerClick } from "lucide-react";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";

export interface AnalyticsViewsCardProps {
  totalPlatformViews: number;
  totalPlatformClicks: number;
  intlLocale: string;
}

export function AnalyticsViewsCard({
  totalPlatformViews,
  totalPlatformClicks,
  intlLocale,
}: AnalyticsViewsCardProps) {
  const { t } = useTranslation();
  return (
    <AnalyticsKpiCard
      className="p-5 border-outline-variant/30 bg-surface-container-low"
      title={t("admin.analytics.viewsAndInteractions")}
      icon={<Eye className="w-4 h-4" />}
      iconToneClassName="bg-tertiary/10 text-tertiary"
    >
      <div className="text-2xl font-black text-on-surface">{totalPlatformViews.toLocaleString(intlLocale)}</div>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-on-surface-variant">
        <MousePointerClick className="w-3 h-3 text-primary" />
        <span>{t("admin.analytics.achievedClicks").replace("{count}", totalPlatformClicks.toLocaleString(intlLocale))}</span>
      </div>
    </AnalyticsKpiCard>
  );
}
