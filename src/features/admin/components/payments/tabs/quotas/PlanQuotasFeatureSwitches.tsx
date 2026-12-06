"use client";

import React from "react";
import { AdminPlanQuotaConfig } from "../../../../types/admin.types";
import { useTranslation } from "@/shared/i18n";
import { Globe, EyeOff, Palette, BarChart2, Headphones, Code, Calendar, Webhook, Sparkles } from "lucide-react";

export interface PlanQuotasFeatureSwitchesProps {
  quotas: AdminPlanQuotaConfig;
  onToggle: (key: keyof AdminPlanQuotaConfig) => void;
}

const FEATURE_KEYS = [
  { key: "allowCustomDomain", icon: <Globe className="w-4 h-4" /> },
  { key: "allowRemoveBranding", icon: <EyeOff className="w-4 h-4" /> },
  { key: "allowAdvancedThemes", icon: <Palette className="w-4 h-4" /> },
  { key: "allowDetailedAnalytics", icon: <BarChart2 className="w-4 h-4" /> },
  { key: "allowPrioritySupport", icon: <Headphones className="w-4 h-4" /> },
  { key: "customCssAllowed", icon: <Code className="w-4 h-4" /> },
  { key: "allowAppointments", icon: <Calendar className="w-4 h-4" /> },
  { key: "allowOutgoingWebhooks", icon: <Webhook className="w-4 h-4" /> },
  { key: "allowAiCopilot", icon: <Sparkles className="w-4 h-4" /> },
] as const;

export function PlanQuotasFeatureSwitches({
  quotas,
  onToggle,
}: PlanQuotasFeatureSwitchesProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <h5 className="font-bold text-xs text-on-surface">{t("admin.financials.quotas.featuresTitle")}</h5>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {FEATURE_KEYS.map((item) => {
          const isEnabled = Boolean(quotas[item.key]);
          const title = t(`admin.financials.quotas.features.${item.key}.title`);
          const desc = t(`admin.financials.quotas.features.${item.key}.desc`);
          return (
            <div key={item.key} className="p-4 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-primary">
                  {item.icon}
                </div>
                <div>
                  <span className="block text-xs font-bold text-on-surface">{title}</span>
                  <span className="text-[11px] text-on-surface-variant">{desc}</span>
                </div>
              </div>
              <button
                type="button"
                aria-pressed={isEnabled}
                data-quota-key={item.key}
                onClick={() => onToggle(item.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isEnabled
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-surface text-on-surface-variant border border-outline-variant/30"
                }`}
              >
                {isEnabled ? t("admin.financials.quotas.enabled") : t("admin.financials.quotas.disabled")}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
