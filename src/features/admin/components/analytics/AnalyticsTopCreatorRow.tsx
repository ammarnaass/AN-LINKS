"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { AdminCreatorLeaderboardItem } from "../../types/admin.types";

export interface AnalyticsTopCreatorRowProps {
  creator: AdminCreatorLeaderboardItem;
  index: number;
  intlLocale: string;
  currencyDisplay: string;
}

export function AnalyticsTopCreatorRow({
  creator,
  index,
  intlLocale,
  currencyDisplay,
}: AnalyticsTopCreatorRowProps) {
  const { t } = useTranslation();
  return (
    <div className="py-3 flex items-center justify-between text-xs">
      <div className="flex items-center gap-3">
        <span className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center font-bold text-on-surface font-mono">
          {index + 1}
        </span>
        <div>
          <p className="font-bold text-on-surface">{creator.displayName}</p>
          <p className="text-[11px] text-primary font-mono" dir="ltr">@{creator.username}</p>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <span className="text-on-surface-variant">{t("admin.analytics.linksCountLabel").replace("{count}", String(creator.linksCount))}</span>
        <span className="text-on-surface-variant">{t("admin.analytics.viewsCountLabel").replace("{count}", String(creator.viewsCount))}</span>
        <span className="font-bold text-primary font-mono">{creator.revenue.toLocaleString(intlLocale)} {currencyDisplay}</span>
      </div>
    </div>
  );
}
