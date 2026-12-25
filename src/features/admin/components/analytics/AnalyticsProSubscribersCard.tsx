"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { Award } from "lucide-react";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";

export function AnalyticsProSubscribersCard({
  proSubscribersCount,
}: {
  proSubscribersCount: number;
}) {
  const { t } = useTranslation();
  return (
    <AnalyticsKpiCard
      className="p-5 border-outline-variant/30 bg-surface-container-low"
      title={t("admin.analytics.proSubscribers")}
      icon={<Award className="w-4 h-4" />}
      iconToneClassName="bg-amber-400/10 text-amber-400"
    >
      <div className="text-2xl font-black text-on-surface">{proSubscribersCount}</div>
      <p className="mt-2 text-[11px] text-amber-400 font-semibold">{t("admin.analytics.proTierSubtitle")}</p>
    </AnalyticsKpiCard>
  );
}
