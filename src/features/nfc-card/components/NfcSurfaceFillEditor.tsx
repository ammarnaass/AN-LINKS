"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { NfcSurfaceFill } from "../types/nfc.types";
import {
  SURFACE_ANGLE_OPTIONS,
  SURFACE_BG_SWATCHES,
} from "../utils/nfc-surface-colors.utils";

interface NfcSurfaceFillEditorProps {
  activeFill: NfcSurfaceFill;
  patchFill: (patch: Partial<NfcSurfaceFill>) => void;
}

export function NfcSurfaceFillEditor({ activeFill, patchFill }: NfcSurfaceFillEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
      <div className="space-y-2">
        <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.fillColor1Label")}</span>
        <div className="flex flex-wrap items-center gap-2">
          {SURFACE_BG_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={t("nfcStudio.customBgPickAria", { hex })}
              onClick={() => patchFill({ color1: hex })}
              className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                activeFill.color1.toLowerCase() === hex.toLowerCase()
                  ? "border-primary scale-110"
                  : "border-outline-variant/40"
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <input
            type="color"
            value={activeFill.color1}
            onChange={(e) => patchFill({ color1: e.target.value })}
            aria-label={t("nfcStudio.customBgInputAria")}
            className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
          />
        </div>
      </div>

      {activeFill.mode === "gradient" && (
        <div className="space-y-2">
          <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.fillColor2Label")}</span>
          <div className="flex flex-wrap items-center gap-2">
            {SURFACE_BG_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => patchFill({ color2: hex })}
                className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                  activeFill.color2.toLowerCase() === hex.toLowerCase()
                    ? "border-primary scale-110"
                    : "border-outline-variant/40"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              value={activeFill.color2}
              onChange={(e) => patchFill({ color2: e.target.value })}
              className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 pt-1">
            <span className="text-[11px] text-on-surface-variant me-1">
              {t("nfcStudio.gradientAngleLabel")}:
            </span>
            {SURFACE_ANGLE_OPTIONS.map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => patchFill({ angle: deg })}
                className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                  activeFill.angle === deg
                    ? "border-primary bg-primary/15 text-primary font-bold"
                    : "border-outline-variant/25 text-on-surface-variant"
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
