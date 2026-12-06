"use client";

import React, { useState } from "react";
import { Check, Palette, Sparkles, Sliders, Image as ImageIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AdvancedColorPicker } from "./AdvancedColorPicker";
import { GradientBuilder } from "./GradientBuilder";
import { BackgroundImagePicker } from "./BackgroundImagePicker";

export interface BackgroundPickerProps {
  backgroundType: "THEME" | "SOLID" | "GRADIENT" | "IMAGE";
  customBackground?: string | null;
  bgOverlayOpacity?: number | null;
  activeThemeName?: string;
  onBackgroundChange: (type: "THEME" | "SOLID" | "GRADIENT" | "IMAGE", value?: string | null) => void;
  onOverlayOpacityChange?: (opacity: number) => void;
}

export function BackgroundPicker({
  backgroundType = "THEME",
  customBackground,
  bgOverlayOpacity = 40,
  activeThemeName,
  onBackgroundChange,
  onOverlayOpacityChange,
}: BackgroundPickerProps) {
  const { t } = useTranslation();

  const SOLID_PRESETS = [
    { hex: "#0f131c", label: t("appearance.solidPresets.layanDark") },
    { hex: "#0b0f17", label: t("appearance.solidPresets.darkGray") },
    { hex: "#020617", label: t("appearance.solidPresets.midnightBlack") },
    { hex: "#1e1b4b", label: t("appearance.solidPresets.darkIndigo") },
    { hex: "#003824", label: t("appearance.solidPresets.deepEmerald") },
    { hex: "#faf7f2", label: t("appearance.solidPresets.offWhite") },
    { hex: "#f8fafc", label: t("appearance.solidPresets.pureWhite") },
    { hex: "#fdfbf7", label: t("appearance.solidPresets.najdSand") },
  ];

  const GRADIENT_PRESETS = [
    { css: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", label: t("appearance.gradientPresets.nightBlue") },
    { css: "linear-gradient(135deg, #003824 0%, #0f131c 100%)", label: t("appearance.gradientPresets.deepEmerald") },
    { css: "linear-gradient(135deg, #251545 0%, #0f0c1b 100%)", label: t("appearance.gradientPresets.neonViolet") },
    { css: "linear-gradient(135deg, #1c0d0d 0%, #451212 100%)", label: t("appearance.gradientPresets.darkSunset") },
    { css: "linear-gradient(135deg, #0c1f38 0%, #000000 100%)", label: t("appearance.gradientPresets.deepOcean") },
    { css: "linear-gradient(135deg, #faf7f2 0%, #ede5d6 100%)", label: t("appearance.gradientPresets.warmSand") },
  ];

  const [customHex, setCustomHex] = useState(
    customBackground && customBackground.startsWith("#") ? customBackground : "#0f131c"
  );

  const handleTabSelect = (type: "THEME" | "SOLID" | "GRADIENT" | "IMAGE") => {
    if (type === "THEME") {
      onBackgroundChange("THEME", null);
    } else if (type === "SOLID") {
      const fallbackColor = customBackground && customBackground.startsWith("#") ? customBackground : customHex;
      onBackgroundChange("SOLID", fallbackColor);
    } else if (type === "GRADIENT") {
      const fallbackGrad = customBackground && customBackground.includes("gradient")
        ? customBackground
        : GRADIENT_PRESETS[0].css;
      onBackgroundChange("GRADIENT", fallbackGrad);
    } else {
      const fallbackImg = customBackground && (customBackground.startsWith("http") || customBackground.startsWith("/uploads/"))
        ? customBackground
        : null;
      onBackgroundChange("IMAGE", fallbackImg);
    }
  };

  const handleCustomHexChange = (hex: string) => {
    setCustomHex(hex);
    onBackgroundChange("SOLID", hex);
  };

  return (
    <section className="bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-surface-container-highest/60">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Palette className="w-5 h-5" />
          </span>
          <div>
            <h3 className="font-bold text-on-surface text-base">{t("appearance.bgSectionTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("appearance.bgSectionSubtitle")}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-surface-container rounded-xl border border-outline-variant/20">
        <button
          type="button"
          onClick={() => handleTabSelect("THEME")}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            backgroundType === "THEME"
              ? "bg-surface-container-high text-primary shadow-sm ring-1 ring-primary/30"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t("appearance.bgTabTheme")}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabSelect("SOLID")}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            backgroundType === "SOLID"
              ? "bg-surface-container-high text-primary shadow-sm ring-1 ring-primary/30"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>{t("appearance.bgTabSolid")}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabSelect("GRADIENT")}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            backgroundType === "GRADIENT"
              ? "bg-surface-container-high text-primary shadow-sm ring-1 ring-primary/30"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{t("appearance.bgTabGradient")}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabSelect("IMAGE")}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            backgroundType === "IMAGE"
              ? "bg-surface-container-high text-primary shadow-sm ring-1 ring-primary/30"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{t("appearance.bgTabImage")}</span>
        </button>
      </div>

      {backgroundType === "THEME" && (
        <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-primary animate-pulse" />
            <p className="text-xs text-on-surface">
              {t("appearance.bgThemeHint")}{" "}
              <span className="font-bold text-primary">{activeThemeName || t("appearance.defaultThemeName")}</span>
            </p>
          </div>
        </div>
      )}

      {backgroundType === "SOLID" && (
        <AdvancedColorPicker
          value={customBackground && customBackground.startsWith("#") ? customBackground : customHex}
          onChange={handleCustomHexChange}
          label={t("appearance.bgSolidLabel")}
          palette={SOLID_PRESETS.map((p) => ({ hex: p.hex, label: p.label }))}
        />
      )}

      {backgroundType === "GRADIENT" && (
        <div className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-on-surface mb-2">{t("appearance.bgGradientPresetsLabel")}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {GRADIENT_PRESETS.map((grad) => {
                const isSelected = customBackground === grad.css;
                return (
                  <button
                    key={grad.css}
                    type="button"
                    onClick={() => onBackgroundChange("GRADIENT", grad.css)}
                    className={`h-16 rounded-xl border p-2 flex flex-col justify-between items-start text-start transition-all overflow-hidden relative ${
                      isSelected
                        ? "ring-2 ring-primary border-primary shadow-lg"
                        : "border-white/15 hover:border-outline-variant"
                    }`}
                    style={{ background: grad.css }}
                  >
                    <span className="text-[11px] font-bold text-white bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-sm">
                      {grad.label}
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

          <GradientBuilder
            value={customBackground}
            onChange={(grad) => onBackgroundChange("GRADIENT", grad)}
          />
        </div>
      )}

      {backgroundType === "IMAGE" && (
        <BackgroundImagePicker
          customBackground={customBackground}
          bgOverlayOpacity={bgOverlayOpacity}
          onImageChange={(url) => onBackgroundChange("IMAGE", url)}
          onOverlayOpacityChange={(op) => onOverlayOpacityChange?.(op)}
        />
      )}
    </section>
  );
}
