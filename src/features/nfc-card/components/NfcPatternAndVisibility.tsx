"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import {
  NFC_CARD_PATTERNS,
  NfcCardConfigDTO,
  NfcDesignConfig,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";

const ACCENT_SWATCHES = ["#4edea3", "#38bdf8", "#f59e0b", "#a855f7", "#f43f5e", "#ffffff"];

interface NfcPatternAndVisibilityProps {
  card: NfcCardConfigDTO;
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

export function NfcPatternAndVisibility({
  card,
  design,
  onPatchCard,
  onPatchDesign,
}: NfcPatternAndVisibilityProps) {
  const { t } = useTranslation();
  const chipChecked = design.showChip !== null ? design.showChip : card.cardPattern === "chip";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-2">
        <label className="text-xs font-bold text-on-surface block">{t("nfcStudio.patternLabel")}</label>
        <div className="flex flex-wrap gap-1.5">
          {NFC_CARD_PATTERNS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onPatchCard({ cardPattern: p.key })}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                card.cardPattern === p.key
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
              }`}
            >
              {t(`nfcStudio.patterns.${p.key}`)}
            </button>
          ))}
        </div>
        <label className="block pt-1 space-y-1">
          <span className="text-[11px] font-semibold text-on-surface-variant">
            {t("nfcStudio.patternOpacityLabel", { val: String(design.patternOpacity) })}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={design.patternOpacity}
            onChange={(e) => onPatchDesign({ patternOpacity: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="space-y-3">
        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface block">{t("nfcStudio.accentLabel")}</label>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={t("nfcStudio.pickColorAria", { hex })}
                onClick={() => onPatchCard({ accentColor: hex })}
                className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                  card.accentColor.toLowerCase() === hex.toLowerCase()
                    ? "border-primary scale-110"
                    : "border-outline-variant/40"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              value={card.accentColor}
              onChange={(e) => onPatchCard({ accentColor: e.target.value })}
              aria-label={t("nfcStudio.customColorAria")}
              className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleSmartChip")}</span>
          <input
            type="checkbox"
            checked={chipChecked}
            onChange={(e) => onPatchDesign({ showChip: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
      </div>
    </div>
  );
}
