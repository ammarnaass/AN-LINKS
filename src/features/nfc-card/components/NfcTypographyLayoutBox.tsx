"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import {
  NfcDesignConfig,
  NfcFontPreset,
  NfcTextAlign,
  NfcTitleSize,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";

const FONTS: NfcFontPreset[] = ["cairo", "tajawal", "ibm_plex", "inter", "mono"];
const SIZES: NfcTitleSize[] = ["sm", "md", "lg"];
const ALIGNS: NfcTextAlign[] = ["auto", "start", "center", "end"];

interface NfcTypographyLayoutBoxProps {
  design: NfcDesignConfig;
  showNfcIcon: boolean;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

export function NfcTypographyLayoutBox({
  design,
  showNfcIcon,
  onPatchCard,
  onPatchDesign,
}: NfcTypographyLayoutBoxProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 p-3.5 rounded-2xl bg-surface-container border border-outline-variant/20">
      <div className="space-y-1.5">
        <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.fontFamilyLabel")}</span>
        <div className="flex flex-wrap gap-1.5">
          {FONTS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onPatchDesign({ fontFamily: f })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                design.fontFamily === f
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
              }`}
            >
              {t(`nfcStudio.fonts.${f}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.titleSizeLabel")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onPatchDesign({ titleSize: s })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  design.titleSize === s
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                }`}
              >
                {t(`nfcStudio.sizes.${s}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.textAlignLabel")}</span>
          <div className="grid grid-cols-4 gap-1">
            {ALIGNS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => onPatchDesign({ textAlign: a })}
                className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  design.textAlign === a
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                }`}
              >
                {t(`nfcStudio.aligns.${a}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-outline-variant/20">
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleBrandLogo")}</span>
          <input
            type="checkbox"
            checked={design.showBrandLogo}
            onChange={(e) => onPatchDesign({ showBrandLogo: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleCardDomain")}</span>
          <input
            type="checkbox"
            checked={design.showCardDomain}
            onChange={(e) => onPatchDesign({ showCardDomain: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleNfcIcon")}</span>
          <input
            type="checkbox"
            checked={showNfcIcon}
            onChange={(e) => onPatchCard({ showNfcIcon: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
      </div>
    </div>
  );
}
