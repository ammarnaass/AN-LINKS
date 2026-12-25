"use client";

import React from "react";
import { AppCard } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Award } from "lucide-react";
import type { AdminCreatorLeaderboardItem } from "../../types/admin.types";
import { AnalyticsTopCreatorRow } from "./AnalyticsTopCreatorRow";

export interface AnalyticsTopCreatorsCardProps {
  creators: AdminCreatorLeaderboardItem[];
  intlLocale: string;
  currencyDisplay: string;
}

export function AnalyticsTopCreatorsCard({
  creators,
  intlLocale,
  currencyDisplay,
}: AnalyticsTopCreatorsCardProps) {
  const { t } = useTranslation();
  return (
    <AppCard className="p-6 bg-surface-container-low border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-bold text-on-surface">{t("admin.analytics.topCreatorsTitle")}</h3>
        </div>
        <span className="text-xs text-on-surface-variant">{t("admin.analytics.topCreatorsSubtitle")}</span>
      </div>

      <div className="divide-y divide-outline-variant/20">
        {creators.map((creator, i) => (
          <AnalyticsTopCreatorRow
            key={creator.id}
            creator={creator}
            index={i}
            intlLocale={intlLocale}
            currencyDisplay={currencyDisplay}
          />
        ))}
      </div>
    </AppCard>
  );
}
