"use client";

import React from "react";
import { AlertTriangle, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { evaluateAppearanceContrast } from "@/shared/utils/appearance-contrast.utils";
import type { AppearanceConfig, PartialAppearanceConfig } from "@/shared/types/appearance-config.types";

interface ContrastSafetyNoticeProps {
  config: AppearanceConfig;
  isLightTheme?: boolean;
  accentColor?: string | null;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

export function ContrastSafetyNotice({
  config,
  isLightTheme,
  accentColor,
  onPatch,
}: ContrastSafetyNoticeProps) {
  const { t } = useTranslation();
  const issues = evaluateAppearanceContrast(config, { isLightTheme, accentColor });

  if (issues.length === 0) return null;

  const first = issues[0];
  const handleAutoFix = () => {
    const patch: PartialAppearanceConfig = {};
    for (const issue of issues) {
      if (issue.slot === "textPrimary") patch.textPrimaryColor = issue.suggestedHex;
      if (issue.slot === "textSecondary") patch.textSecondaryColor = issue.suggestedHex;
      if (issue.slot === "buttonText") patch.buttonTextColor = issue.suggestedHex;
    }
    onPatch(patch);
  };

  return (
    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2.5 text-xs">
      <div className="flex items-start gap-2 text-amber-300 min-w-0">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-bold">{t("appearance.contrastNotice.title")}</p>
          <p className="text-[11px] opacity-90">
            {t("appearance.contrastNotice.desc", {
              slot: t(`appearance.contrastNotice.slots.${first.slot}`),
              ratio: String(first.ratio),
              required: String(first.required),
            })}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAutoFix}
        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 hover:opacity-90 transition cursor-pointer shrink-0"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>{t("appearance.contrastNotice.fixBtn")}</span>
      </button>
    </div>
  );
}
