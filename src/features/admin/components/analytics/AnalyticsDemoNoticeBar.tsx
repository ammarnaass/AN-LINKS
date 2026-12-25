"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { ShieldCheck } from "lucide-react";

export interface AnalyticsDemoNoticeBarProps {
  includeDemoData?: boolean;
  onToggleIncludeDemoData?: (next: boolean) => void;
}

export function AnalyticsDemoNoticeBar({
  includeDemoData = false,
  onToggleIncludeDemoData,
}: AnalyticsDemoNoticeBarProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-outline-variant/25 bg-surface-container-low/80 text-xs">
      <div className="flex items-center gap-2 text-on-surface-variant">
        <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
        <span>
          {includeDemoData
            ? t("admin.analytics.demoIncludedNotice")
            : t("admin.analytics.productionOnlyNotice")}
        </span>
      </div>
      {onToggleIncludeDemoData && (
        <label className="inline-flex items-center gap-2 font-semibold text-on-surface cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={includeDemoData}
            onChange={(e) => onToggleIncludeDemoData(e.target.checked)}
            className="w-4 h-4 accent-primary rounded cursor-pointer"
          />
          <span>{t("admin.analytics.toggleIncludeDemo")}</span>
        </label>
      )}
    </div>
  );
}
