"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioFrameBlur,
  BioFramePadding,
  BioFrameRadius,
  BioFrameShadow,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const RADII: BioFrameRadius[] = ["none", "md", "xl", "2xl", "3xl"];
const BLURS: BioFrameBlur[] = ["none", "sm", "md", "lg", "xl"];
const PADDINGS: BioFramePadding[] = ["compact", "normal", "airy"];
const SHADOWS: BioFrameShadow[] = ["none", "soft", "strong", "glow"];

export function FrameContainerControls({ config, onPatch }: StudioControlProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("عرض الإطار الرئيسي", "Frame Max Width", "Largeur max")}</span>
            <span className="text-primary font-bold">{config.frameMaxWidth}px</span>
          </span>
          <input
            type="range"
            min={380}
            max={720}
            step={10}
            value={config.frameMaxWidth}
            onChange={(e) => onPatch({ frameMaxWidth: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("شفافية خلفية الإطار", "Frame Opacity", "Opacité du cadre")}</span>
            <span className="text-primary font-bold">{config.frameBgOpacity}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={config.frameBgOpacity}
            onChange={(e) => onPatch({ frameBgOpacity: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <span className="text-xs font-semibold text-on-surface">{l("لون الإطار", "Frame Color", "Couleur du cadre")}</span>
          <div className="flex items-center gap-2">
            {config.frameBgColor && (
              <button
                type="button"
                onClick={() => onPatch({ frameBgColor: null })}
                className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
              >
                {l("مسح", "Clear", "Eff.")}
              </button>
            )}
            <input
              type="color"
              value={config.frameBgColor || "#111827"}
              onChange={(e) => onPatch({ frameBgColor: e.target.value })}
              className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
          <span className="text-xs font-semibold text-on-surface">{l("لون الحدود", "Border Color", "Couleur bordure")}</span>
          <div className="flex items-center gap-2">
            {config.frameBorderColor && (
              <button
                type="button"
                onClick={() => onPatch({ frameBorderColor: null })}
                className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
              >
                {l("مسح", "Clear", "Eff.")}
              </button>
            )}
            <input
              type="color"
              value={config.frameBorderColor || "#4edea3"}
              onChange={(e) => onPatch({ frameBorderColor: e.target.value })}
              className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("انحناء الإطار", "Corner Radius", "Arrondi")}</span>
          <div className="grid grid-cols-5 gap-1.5">
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onPatch({ frameRadius: r })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.frameRadius === r
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("ضبابية الزجاج", "Glass Blur", "Flou verre")}</span>
          <div className="grid grid-cols-5 gap-1.5">
            {BLURS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onPatch({ frameBackdropBlur: b })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.frameBackdropBlur === b
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("الحشو الداخلي", "Padding", "Marge interne")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {PADDINGS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPatch({ framePadding: p })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.framePadding === p
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {p === "compact" ? l("مضغوط", "Compact", "Compact") : p === "airy" ? l("واسع", "Airy", "Aéré") : l("عادي", "Normal", "Normal")}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">{l("ظل الإطار", "Shadow", "Ombre")}</span>
          <div className="grid grid-cols-4 gap-1.5">
            {SHADOWS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onPatch({ frameShadow: s })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  config.frameShadow === s
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {s === "none" ? l("بدون", "None", "Non") : s === "soft" ? l("ناعم", "Soft", "Doux") : s === "strong" ? l("قوي", "Strong", "Fort") : l("توهج", "Glow", "Halo")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <label className="space-y-1.5 block">
        <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
          <span>{l("سمك حدود الإطار", "Border Width", "Épaisseur bordure")}</span>
          <span className="text-primary font-bold">{config.frameBorderWidth}px</span>
        </span>
        <input
          type="range"
          min={0}
          max={4}
          value={config.frameBorderWidth}
          onChange={(e) => onPatch({ frameBorderWidth: Number(e.target.value) })}
          className="w-full accent-primary cursor-pointer"
        />
      </label>
    </div>
  );
}
