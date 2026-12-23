"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioBgPattern,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const PATTERNS: BioBgPattern[] = ["none", "dots", "grid", "noise", "aurora"];

export function AtmosphereControls({ config, onPatch }: StudioControlProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  const patternLabels: Record<BioBgPattern, string> = {
    none: l("بدون", "None", "Aucun"),
    dots: l("نقاط", "Dots", "Points"),
    grid: l("شبكة", "Grid", "Grille"),
    noise: l("ملمس", "Noise", "Grain"),
    aurora: l("شفق", "Aurora", "Aurore"),
  };

  return (
    <div className="space-y-4 pt-3 border-t border-outline-variant/15">
      <div className="space-y-2">
        <span className="text-xs font-bold text-on-surface block">
          {l("نمط الخلفية الهندسي", "Background Pattern", "Motif de fond")}
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {PATTERNS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPatch({ bgPattern: p })}
              className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                config.bgPattern === p
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
              }`}
            >
              {patternLabels[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("ضبابية الخلفية", "Background Blur", "Flou de fond")}</span>
            <span className="text-primary font-bold">{config.bgBlur}px</span>
          </span>
          <input
            type="range"
            min={0}
            max={24}
            value={config.bgBlur}
            onChange={(e) => onPatch({ bgBlur: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("سطوع الخلفية", "Brightness", "Luminosité")}</span>
            <span className="text-primary font-bold">{config.bgBrightness}%</span>
          </span>
          <input
            type="range"
            min={50}
            max={130}
            step={5}
            value={config.bgBrightness}
            onChange={(e) => onPatch({ bgBrightness: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <span className="text-xs font-semibold text-on-surface">{l("لون التظليل", "Overlay Color", "Couleur voile")}</span>
          <input
            type="color"
            value={config.overlayColor}
            onChange={(e) => onPatch({ overlayColor: e.target.value })}
            className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
          />
        </label>

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <button
            type="button"
            onClick={() => onPatch({ ambientGlowEnabled: !config.ambientGlowEnabled })}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              config.ambientGlowEnabled
                ? "bg-primary/15 text-primary"
                : "bg-surface-container-high text-on-surface-variant"
            }`}
          >
            {l("التوهج المحيطي", "Ambient Glow", "Halo ambiant")}
          </button>
          <input
            type="color"
            value={config.ambientGlowColor || "#4edea3"}
            onChange={(e) => onPatch({ ambientGlowColor: e.target.value, ambientGlowEnabled: true })}
            className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
