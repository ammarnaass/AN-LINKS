"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioContentDensity,
  BioLineHeight,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const LINE_HEIGHTS: BioLineHeight[] = ["tight", "normal", "relaxed"];
const DENSITIES: BioContentDensity[] = ["compact", "normal", "airy"];

export function TypographySpacingControls({ config, onPatch }: StudioControlProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  return (
    <div className="space-y-4 pt-3 border-t border-outline-variant/15">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <span className="text-xs font-semibold text-on-surface">{l("لون النص الأساسي", "Primary Text", "Texte principal")}</span>
          <div className="flex items-center gap-1.5">
            {config.textPrimaryColor && (
              <button
                type="button"
                onClick={() => onPatch({ textPrimaryColor: null })}
                className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
              >
                ×
              </button>
            )}
            <input
              type="color"
              value={config.textPrimaryColor || "#f8fafc"}
              onChange={(e) => onPatch({ textPrimaryColor: e.target.value })}
              className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <span className="text-xs font-semibold text-on-surface">{l("لون النص الثانوي", "Secondary Text", "Texte secondaire")}</span>
          <div className="flex items-center gap-1.5">
            {config.textSecondaryColor && (
              <button
                type="button"
                onClick={() => onPatch({ textSecondaryColor: null })}
                className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
              >
                ×
              </button>
            )}
            <input
              type="color"
              value={config.textSecondaryColor || "#94a3b8"}
              onChange={(e) => onPatch({ textSecondaryColor: e.target.value })}
              className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("حجم الاسم", "Display Name Size", "Taille du nom")}</span>
            <span className="text-primary font-bold">{config.displayNameSize}px</span>
          </span>
          <input
            type="range"
            min={16}
            max={36}
            value={config.displayNameSize}
            onChange={(e) => onPatch({ displayNameSize: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("حجم النبذة", "Bio Text Size", "Taille de bio")}</span>
            <span className="text-primary font-bold">{config.bioSize}px</span>
          </span>
          <input
            type="range"
            min={12}
            max={20}
            value={config.bioSize}
            onChange={(e) => onPatch({ bioSize: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("تباعد الأسطر", "Line Height", "Interligne")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {LINE_HEIGHTS.map((lh) => (
              <button
                key={lh}
                type="button"
                onClick={() => onPatch({ bioLineHeight: lh })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.bioLineHeight === lh
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {lh === "tight" ? l("ضيق", "Tight", "Serré") : lh === "relaxed" ? l("واسع", "Relaxed", "Aéré") : l("عادي", "Normal", "Normal")}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("كثافة الصفحة", "Content Density", "Densité")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {DENSITIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onPatch({ contentDensity: d })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.contentDensity === d
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {d === "compact" ? l("مضغوط", "Compact", "Compact") : d === "airy" ? l("مريح", "Airy", "Aéré") : l("متوازن", "Normal", "Normal")}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
