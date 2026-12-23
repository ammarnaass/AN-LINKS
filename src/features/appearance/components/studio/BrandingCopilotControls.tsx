"use client";

import React from "react";
import Link from "next/link";
import { Bot, Lock, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioCopilotPosition,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface BrandingCopilotControlsProps {
  config: AppearanceConfig;
  allowRemoveBranding?: boolean;
  allowAiCopilot?: boolean;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

export function BrandingCopilotControls({
  config,
  allowRemoveBranding = false,
  allowAiCopilot = false,
  onPatch,
}: BrandingCopilotControlsProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-3 border-t border-outline-variant/15">
      <div className="flex items-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-primary" />
        <h4 className="text-xs font-bold text-on-surface">{t("appearance.brandingCopilot.title")}</h4>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
            <span>{t("appearance.brandingCopilot.showBrandingLabel")}</span>
            {!allowRemoveBranding && (
              <Link href="/pricing" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-bold hover:underline">
                <Lock className="w-2.5 h-2.5" />
                <span>{t("appearance.brandingCopilot.upgradeBadge")}</span>
              </Link>
            )}
          </div>
          <button
            type="button"
            disabled={!allowRemoveBranding}
            onClick={() => onPatch({ showFooterBranding: !config.showFooterBranding })}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              (!allowRemoveBranding || config.showFooterBranding)
                ? "border-primary bg-primary/15 text-primary"
                : "border-outline-variant/30 bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {(!allowRemoveBranding || config.showFooterBranding) ? "ON" : "OFF"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
            <Bot className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{t("appearance.brandingCopilot.showAiCopilotLabel")}</span>
            {!allowAiCopilot && (
              <Link href="/pricing" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-bold hover:underline">
                <Lock className="w-2.5 h-2.5" />
                <span>{t("appearance.brandingCopilot.upgradeBadge")}</span>
              </Link>
            )}
          </div>
          <button
            type="button"
            disabled={!allowAiCopilot}
            onClick={() => onPatch({ showAiCopilot: !config.showAiCopilot })}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              allowAiCopilot && config.showAiCopilot
                ? "border-primary bg-primary/15 text-primary"
                : "border-outline-variant/30 bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {allowAiCopilot && config.showAiCopilot ? "ON" : "OFF"}
          </button>
        </div>

        {allowAiCopilot && config.showAiCopilot && (
          <div className="grid grid-cols-2 gap-1.5">
            {(["bottom-end", "bottom-start"] as BioCopilotPosition[]).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => onPatch({ aiCopilotPosition: pos })}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  config.aiCopilotPosition === pos
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {pos === "bottom-end" ? t("appearance.brandingCopilot.posEnd") : t("appearance.brandingCopilot.posStart")}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
