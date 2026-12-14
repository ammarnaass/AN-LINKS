"use client";

import React from "react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";

export interface ProfileStatsBarProps {
  linksCount?: number;
  socialsCount: number;
}

export function ProfileStatsBar({ linksCount, socialsCount }: ProfileStatsBarProps) {
  const { t, locale } = useTranslation();
  if (linksCount === undefined && socialsCount === 0) return null;

  const numLocale = toIntlLocale(locale);

  return (
    <div className="flex items-center justify-center gap-6 w-full bg-surface-container/60 rounded-xl p-2.5 mb-6 border border-outline-variant/25 text-center shadow-xs">
      {linksCount !== undefined && (
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-primary">{linksCount.toLocaleString(numLocale)}</span>
          <span className="text-[10px] text-on-surface-variant">{t("bio.activeLinksCount")}</span>
        </div>
      )}
      {socialsCount > 0 && (
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-tertiary">{socialsCount.toLocaleString(numLocale)}</span>
          <span className="text-[10px] text-on-surface-variant">{t("bio.socialPlatformsCount")}</span>
        </div>
      )}
    </div>
  );
}
