"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { SURFACE_TEXT_SWATCHES } from "../utils/nfc-surface-colors.utils";

interface NfcSurfaceTextColorEditorProps {
  activeTextColor: string | null;
  cardTextColor: string;
  patchText: (color: string | null) => void;
}

export function NfcSurfaceTextColorEditor({
  activeTextColor,
  cardTextColor,
  patchText,
}: NfcSurfaceTextColorEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/20">
      <div className="space-y-1.5">
        <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.faceTextColorLabel")}</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => patchText(null)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              activeTextColor === null
                ? "border-primary bg-primary/15 text-primary"
                : "border-outline-variant/25 text-on-surface-variant"
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t("nfcStudio.resetToPresetText")}</span>
          </button>
          {SURFACE_TEXT_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={t("nfcStudio.customTextPickAria", { hex })}
              onClick={() => patchText(hex)}
              className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                activeTextColor?.toLowerCase() === hex.toLowerCase()
                  ? "border-primary scale-110"
                  : "border-outline-variant/40"
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <input
            type="color"
            value={activeTextColor || cardTextColor || "#ffffff"}
            onChange={(e) => patchText(e.target.value)}
            aria-label={t("nfcStudio.customTextInputAria")}
            className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
          />
        </div>
      </div>
    </div>
  );
}
