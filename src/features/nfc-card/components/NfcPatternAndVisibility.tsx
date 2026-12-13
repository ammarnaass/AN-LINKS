"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import {
  NFC_CARD_PATTERNS,
  NfcCardConfigDTO,
  UpdateNfcCardInput,
} from "../types/nfc.types";

const ACCENT_SWATCHES = ["#4edea3", "#38bdf8", "#f59e0b", "#a855f7", "#f43f5e", "#ffffff"];

interface NfcPatternAndVisibilityProps {
  card: NfcCardConfigDTO;
  toggles: { key: keyof UpdateNfcCardInput; label: string; checked: boolean }[];
  onPatch: (patch: UpdateNfcCardInput) => void;
}

export function NfcPatternAndVisibility({
  card,
  toggles,
  onPatch,
}: NfcPatternAndVisibilityProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface">{t("nfcStudio.patternLabel")}</label>
          <div className="flex flex-wrap gap-1.5">
            {NFC_CARD_PATTERNS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => onPatch({ cardPattern: p.key })}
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
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface">{t("nfcStudio.accentLabel")}</label>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={t("nfcStudio.pickColorAria", { hex })}
                onClick={() => onPatch({ accentColor: hex })}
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
              onChange={(e) => onPatch({ accentColor: e.target.value })}
              aria-label={t("nfcStudio.customColorAria")}
              className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-outline-variant/20">
        {toggles.map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer"
          >
            <span className="text-xs font-semibold text-on-surface">{item.label}</span>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => onPatch({ [item.key]: e.target.checked })}
              className="w-4 h-4 accent-primary rounded"
            />
          </label>
        ))}
      </div>
    </>
  );
}
