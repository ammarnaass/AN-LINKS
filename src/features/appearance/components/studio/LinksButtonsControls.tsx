"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioButtonHeight,
  BioButtonHover,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const HEIGHTS: BioButtonHeight[] = ["compact", "normal", "tall"];
const HOVERS: BioButtonHover[] = ["none", "lift", "glow", "scale", "pulse"];

export function LinksButtonsControls({ config, onPatch }: StudioControlProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  const colorFields: Array<{ key: "buttonBgColor" | "buttonTextColor" | "buttonBorderColor"; label: string; fallback: string }> = [
    { key: "buttonBgColor", label: l("خلفية الأزرار", "Button Bg", "Fond boutons"), fallback: "#1e293b" },
    { key: "buttonTextColor", label: l("لون النص", "Text Color", "Couleur texte"), fallback: "#f8fafc" },
    { key: "buttonBorderColor", label: l("لون الحدود", "Border Color", "Bordure"), fallback: "#4edea3" },
  ];

  const hoverLabel = (h: BioButtonHover) => {
    if (h === "none") return l("بدون", "None", "Non");
    if (h === "lift") return l("رفع", "Lift", "Lever");
    if (h === "glow") return l("توهج", "Glow", "Halo");
    if (h === "scale") return l("تكبير", "Scale", "Zoom");
    return l("نبض", "Pulse", "Pouls");
  };

  return (
    <div className="space-y-4 pt-3 border-t border-outline-variant/15">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {colorFields.map((f) => (
          <label key={f.key} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
            <span className="text-[11px] font-semibold text-on-surface truncate">{f.label}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {config[f.key] && (
                <button
                  type="button"
                  onClick={() => onPatch({ [f.key]: null })}
                  className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
                >
                  ×
                </button>
              )}
              <input
                type="color"
                value={config[f.key] || f.fallback}
                onChange={(e) => onPatch({ [f.key]: e.target.value })}
                className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
          </label>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("المسافة بين الروابط", "Link Gap", "Espacement")}</span>
            <span className="text-primary font-bold">{config.buttonGap}px</span>
          </span>
          <input
            type="range"
            min={6}
            max={28}
            value={config.buttonGap}
            onChange={(e) => onPatch({ buttonGap: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("سمك حدود الأزرار", "Border Width", "Épaisseur bordure")}</span>
            <span className="text-primary font-bold">{config.buttonBorderWidth}px</span>
          </span>
          <input
            type="range"
            min={0}
            max={4}
            value={config.buttonBorderWidth}
            onChange={(e) => onPatch({ buttonBorderWidth: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("ارتفاع الزر", "Button Height", "Hauteur")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {HEIGHTS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onPatch({ buttonHeight: h })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.buttonHeight === h
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {h === "compact" ? l("مضغوط", "Compact", "Compact") : h === "tall" ? l("مرتفع", "Tall", "Haut") : l("عادي", "Normal", "Normal")}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("محاذاة النص", "Text Align", "Alignement")}</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(["center", "start"] as const).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => onPatch({ buttonTextAlign: a })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.buttonTextAlign === a
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {a === "center" ? l("وسط", "Center", "Centre") : l("بداية", "Start", "Début")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-on-surface-variant block">{l("حركة التمرير", "Hover Effect", "Effet survol")}</span>
        <div className="grid grid-cols-5 gap-1.5">
          {HOVERS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => onPatch({ buttonHoverEffect: h })}
              className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                config.buttonHoverEffect === h
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
              }`}
            >
              {hoverLabel(h)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
