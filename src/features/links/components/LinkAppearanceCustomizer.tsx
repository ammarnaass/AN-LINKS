"use client";

import React from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";
import { LinkBentoSpanSelector } from "./LinkBentoSpanSelector";
import { LinkThumbnailUploader } from "./LinkThumbnailUploader";
import { LinkColorOverrides } from "./LinkColorOverrides";

interface LinkAppearanceCustomizerProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

export function LinkAppearanceCustomizer({ link, onUpdate }: LinkAppearanceCustomizerProps) {
  const { t } = useTranslation();

  const SHADOW_OPTIONS = [
    { id: "none", label: t("links.shadowNone") },
    { id: "soft", label: t("links.shadowSoft") },
    { id: "strong", label: t("links.shadowStrong") },
    { id: "glow", label: t("links.shadowGlow") },
  ];

  const handleResetToTheme = () => {
    onUpdate({
      ...link,
      thumbnailUrl: null,
      customBgColor: null,
      customTextColor: null,
      customBorderColor: null,
      customShadow: null,
      bentoSpan: "1x1",
    });
  };

  const hasAnyCustomization = Boolean(
    link.thumbnailUrl ||
    link.customBgColor ||
    link.customTextColor ||
    link.customBorderColor ||
    link.customShadow ||
    (link.bentoSpan && link.bentoSpan !== "1x1")
  );

  return (
    <div className="mt-3 pt-3 border-t border-outline-variant/30 space-y-4 animate-in fade-in duration-200 text-xs">
      <LinkThumbnailUploader link={link} onUpdate={onUpdate} />
      <LinkColorOverrides link={link} onUpdate={onUpdate} />

      <div className="space-y-1.5 pt-1">
        <label className="font-semibold text-on-surface flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span>{t("links.shadowTitle")}</span>
        </label>
        <div className="grid grid-cols-4 gap-2">
          {SHADOW_OPTIONS.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => onUpdate({ ...link, customShadow: sh.id })}
              className={`py-1.5 px-2 rounded-lg text-center font-medium transition ${
                (link.customShadow || "none") === sh.id
                  ? "bg-primary text-on-primary font-bold shadow-sm"
                  : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {sh.label}
            </button>
          ))}
        </div>
      </div>

      <LinkBentoSpanSelector value={link.bentoSpan} onChange={(bentoSpan) => onUpdate({ ...link, bentoSpan })} />

      {hasAnyCustomization && (
        <div className="flex justify-end pt-2 border-t border-white/5">
          <button
            type="button"
            onClick={handleResetToTheme}
            className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-error-container/20 text-on-surface-variant hover:text-error transition flex items-center gap-1.5 font-semibold text-[11px]"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t("links.resetTheme")}</span>
          </button>
        </div>
      )}
    </div>
  );
}
