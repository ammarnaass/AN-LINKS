"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { AppInput } from "@/shared/ui";
import {
  NfcCardConfigDTO,
  NfcDesignConfig,
  NfcQrSize,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";

const QR_SIZES: NfcQrSize[] = ["sm", "md", "lg"];

interface NfcBackCustomizationBoxProps {
  card: NfcCardConfigDTO;
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

export function NfcBackCustomizationBox({
  card,
  design,
  onPatchCard,
  onPatchDesign,
}: NfcBackCustomizationBoxProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 p-3.5 rounded-2xl bg-surface-container border border-outline-variant/20">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        <AppInput
          label={t("nfcStudio.backPromptLabel")}
          value={design.backPrompt}
          maxLength={60}
          onChange={(e) => onPatchDesign({ backPrompt: e.target.value.slice(0, 60) })}
          placeholder={t("nfcStudio.backPromptPlaceholder")}
        />

        <div className="space-y-1.5">
          <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.qrSizeLabel")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {QR_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onPatchDesign({ qrSize: s })}
                className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  design.qrSize === s
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                }`}
              >
                {t(`nfcStudio.sizes.${s}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-outline-variant/20">
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleQrBack")}</span>
          <input
            type="checkbox"
            checked={card.showQrOnBack}
            onChange={(e) => onPatchCard({ showQrOnBack: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 cursor-pointer">
          <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleBarcodeBack")}</span>
          <input
            type="checkbox"
            checked={card.showBarcodeOnBack}
            onChange={(e) => onPatchCard({ showBarcodeOnBack: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
      </div>
    </div>
  );
}
