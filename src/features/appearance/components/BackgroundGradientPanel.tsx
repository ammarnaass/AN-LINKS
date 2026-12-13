"use client";

import React from "react";
import { Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { GradientBuilder } from "./GradientBuilder";

export const GRADIENT_BG_PRESETS = [
  { css: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", key: "appearance.gradientPresets.nightBlue" },
  { css: "linear-gradient(135deg, #003824 0%, #0f131c 100%)", key: "appearance.gradientPresets.deepEmerald" },
  { css: "linear-gradient(135deg, #251545 0%, #0f0c1b 100%)", key: "appearance.gradientPresets.neonViolet" },
  { css: "linear-gradient(135deg, #1c0d0d 0%, #451212 100%)", key: "appearance.gradientPresets.darkSunset" },
  { css: "linear-gradient(135deg, #0c1f38 0%, #000000 100%)", key: "appearance.gradientPresets.deepOcean" },
  { css: "linear-gradient(135deg, #faf7f2 0%, #ede5d6 100%)", key: "appearance.gradientPresets.warmSand" },
] as const;

export const SOLID_BG_PRESET_DEFS = [
  { hex: "#0f131c", key: "appearance.solidPresets.layanDark" },
  { hex: "#0b0f17", key: "appearance.solidPresets.darkGray" },
  { hex: "#020617", key: "appearance.solidPresets.midnightBlack" },
  { hex: "#1e1b4b", key: "appearance.solidPresets.darkIndigo" },
  { hex: "#003824", key: "appearance.solidPresets.deepEmerald" },
  { hex: "#faf7f2", key: "appearance.solidPresets.offWhite" },
  { hex: "#f8fafc", key: "appearance.solidPresets.pureWhite" },
  { hex: "#fdfbf7", key: "appearance.solidPresets.najdSand" },
] as const;

/** Curated gradient presets grid plus custom CSS linear-gradient builder. */
export function BackgroundGradientPanel({
  customBackground,
  onSelectGradient,
}: {
  customBackground?: string | null;
  onSelectGradient: (gradCss: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-semibold text-on-surface mb-2">{t("appearance.bgGradientPresetsLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {GRADIENT_BG_PRESETS.map((grad) => {
            const isSelected = customBackground === grad.css;
            return (
              <button
                key={grad.css}
                type="button"
                onClick={() => onSelectGradient(grad.css)}
                className={`h-16 rounded-xl border p-2 flex flex-col justify-between items-start text-start transition-all overflow-hidden relative ${
                  isSelected ? "ring-2 ring-primary border-primary shadow-lg" : "border-white/15 hover:border-outline-variant"
                }`}
                style={{ background: grad.css }}
              >
                <span className="text-[11px] font-bold text-white bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-sm">
                  {t(grad.key)}
                </span>
                {isSelected && (
                  <div className="absolute top-2 end-2 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shadow">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <GradientBuilder value={customBackground} onChange={onSelectGradient} />
    </div>
  );
}
