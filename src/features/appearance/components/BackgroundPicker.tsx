"use client";

import React, { useState } from "react";
import { Palette, Sparkles, Sliders, Image as ImageIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AdvancedColorPicker } from "./AdvancedColorPicker";
import { BackgroundImagePicker } from "./BackgroundImagePicker";
import {
  BackgroundGradientPanel,
  GRADIENT_BG_PRESETS,
  SOLID_BG_PRESET_DEFS,
} from "./BackgroundGradientPanel";

export interface BackgroundPickerProps {
  backgroundType: "THEME" | "SOLID" | "GRADIENT" | "IMAGE";
  customBackground?: string | null;
  bgOverlayOpacity?: number | null;
  activeThemeName?: string;
  onBackgroundChange: (type: "THEME" | "SOLID" | "GRADIENT" | "IMAGE", value?: string | null) => void;
  onOverlayOpacityChange?: (opacity: number) => void;
}

const BG_TABS = [
  { id: "THEME", labelKey: "appearance.bgTabTheme", Icon: Sparkles },
  { id: "SOLID", labelKey: "appearance.bgTabSolid", Icon: Palette },
  { id: "GRADIENT", labelKey: "appearance.bgTabGradient", Icon: Sliders },
  { id: "IMAGE", labelKey: "appearance.bgTabImage", Icon: ImageIcon },
] as const;

export function BackgroundPicker({
  backgroundType = "THEME",
  customBackground,
  bgOverlayOpacity = 40,
  activeThemeName,
  onBackgroundChange,
  onOverlayOpacityChange,
}: BackgroundPickerProps) {
  const { t } = useTranslation();
  const [customHex, setCustomHex] = useState(
    customBackground && customBackground.startsWith("#") ? customBackground : "#0f131c"
  );

  const handleTabSelect = (type: "THEME" | "SOLID" | "GRADIENT" | "IMAGE") => {
    if (type === "THEME") {
      onBackgroundChange("THEME", null);
    } else if (type === "SOLID") {
      onBackgroundChange("SOLID", customBackground?.startsWith("#") ? customBackground : customHex);
    } else if (type === "GRADIENT") {
      onBackgroundChange(
        "GRADIENT",
        customBackground?.includes("gradient") ? customBackground : GRADIENT_BG_PRESETS[0].css
      );
    } else {
      const img = customBackground && (customBackground.startsWith("http") || customBackground.startsWith("/uploads/")) ? customBackground : null;
      onBackgroundChange("IMAGE", img);
    }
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
        {BG_TABS.map(({ id, labelKey, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleTabSelect(id)}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              backgroundType === id ? "bg-surface-container-high text-primary shadow-sm ring-1 ring-primary/30" : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{t(labelKey)}</span>
          </button>
        ))}
      </div>

      {backgroundType === "THEME" && (
        <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-primary animate-pulse" />
            <p className="text-xs text-on-surface">
              {t("appearance.bgThemeHint")} <span className="font-bold text-primary">{activeThemeName || t("appearance.defaultThemeName")}</span>
            </p>
          </div>
        </div>
      )}

      {backgroundType === "SOLID" && (
        <AdvancedColorPicker
          value={customBackground?.startsWith("#") ? customBackground : customHex}
          onChange={(hex) => {
            setCustomHex(hex);
            onBackgroundChange("SOLID", hex);
          }}
          label={t("appearance.bgSolidLabel")}
          palette={SOLID_BG_PRESET_DEFS.map((p) => ({ hex: p.hex, label: t(p.key) }))}
        />
      )}

      {backgroundType === "GRADIENT" && (
        <BackgroundGradientPanel
          customBackground={customBackground}
          onSelectGradient={(grad) => onBackgroundChange("GRADIENT", grad)}
        />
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
