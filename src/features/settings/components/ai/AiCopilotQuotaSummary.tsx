"use client";

import React from "react";
import { Bot } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface AiQuotaSummaryInfo {
  model: string;
  allowed: boolean;
  planName: string;
  dailyUsed: number;
  dailyLimit: number;
}

/** Displays lifetime generation count, active AI model, and daily plan quota bar. */
export function AiCopilotQuotaSummary({
  totalGenerations,
  quotaInfo,
}: {
  totalGenerations: number;
  quotaInfo: AiQuotaSummaryInfo;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-2xl bg-surface-container/60 border border-outline-variant/30">
      <div className="space-y-1">
        <span className="text-[11px] text-on-surface-variant flex items-center gap-1 font-medium">
          <Bot className="w-3.5 h-3.5 text-primary" />
          <span>{t("settings.aiTotalGens")}</span>
        </span>
        <p className="text-base font-bold text-on-surface font-mono">
          {t("settings.aiRequestsCount", { count: totalGenerations })}
        </p>
      </div>
      <div className="space-y-1">
        <span className="text-[11px] text-on-surface-variant font-medium">{t("settings.aiModelLabel")}</span>
        <p className="text-sm font-bold text-primary font-mono">{quotaInfo.model}</p>
      </div>
      <div className="space-y-1">
        <span className="text-[11px] text-on-surface-variant font-medium">{t("settings.aiQuotaStatus")}</span>
        <p className={`text-sm font-bold ${quotaInfo.allowed ? "text-emerald-400" : "text-amber-400"}`}>
          {quotaInfo.allowed
            ? t("settings.aiQuotaEnabled", {
                used: quotaInfo.dailyUsed,
                limit: quotaInfo.dailyLimit || "∞",
                plan: quotaInfo.planName,
              })
            : t("settings.aiQuotaUpgrade", {
                used: quotaInfo.dailyUsed,
                limit: quotaInfo.dailyLimit,
              })}
        </p>
      </div>
    </div>
  );
}
