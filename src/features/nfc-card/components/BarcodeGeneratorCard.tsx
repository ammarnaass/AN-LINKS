"use client";

import React from "react";
import { Barcode, Contact, Download } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton, AppCard, AppInput } from "@/shared/ui";
import { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { downloadBlob } from "../utils/nfc-canvas-export.utils";

/** Compute WCAG relative contrast ratio between two hex colors for QR legibility warnings. */
export function computeQrContrastRatio(fgHex: string, bgHex: string): number {
  const hexToRgb = (hex: string): [number, number, number] | null => {
    const clean = hex.trim().replace(/^#/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const lum = (rgb: [number, number, number]) => {
    const m = rgb.map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  };
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return 21;
  const l1 = lum(fg);
  const l2 = lum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function BarcodeGeneratorCard({
  card,
  barcodeSvg,
  onPatch,
  onDownloadVCard,
}: {
  card: NfcCardConfigDTO;
  barcodeSvg: string;
  onPatch: (patch: UpdateNfcCardInput) => void;
  onDownloadVCard: () => void;
}) {
  const { t } = useTranslation();
  const barcodeLength = (card.barcodeValue || "").length;

  return (
    <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-4">
      <div className="flex items-center gap-2.5">
        <Barcode className="w-4 h-4 text-primary" />
        <div>
          <h3 className="text-sm font-bold text-on-surface">{t("nfcStudio.barcodeTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("nfcStudio.barcodeSubtitle")}</p>
        </div>
      </div>

      <AppInput
        label={t("nfcStudio.barcodeInputLabel")}
        value={card.barcodeValue}
        maxLength={32}
        onChange={(e) => onPatch({ barcodeValue: e.target.value.replace(/[^\x20-\x7e]/g, "").slice(0, 32) })}
        placeholder={`AN-${card.username.toUpperCase()}`}
        dir="ltr"
      />

      {barcodeLength > 20 && (
        <p className="text-[11px] text-amber-400 font-semibold">{t("nfcStudio.barcodeLengthHint")}</p>
      )}

      <div
        className="w-full max-w-sm mx-auto rounded-2xl bg-white p-3 border border-outline-variant/30 shadow-sm [&>svg]:w-full [&>svg]:h-auto"
        dangerouslySetInnerHTML={{ __html: barcodeSvg }}
      />

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/20">
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => downloadBlob(barcodeSvg, `${card.username}-barcode.svg`, "image/svg+xml")}
          leftIcon={<Download className="w-3.5 h-3.5" />}
        >
          {t("nfcStudio.downloadBarcodeSvg")}
        </AppButton>
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={onDownloadVCard}
          leftIcon={<Contact className="w-3.5 h-3.5" />}
        >
          {t("nfcStudio.downloadVCard")}
        </AppButton>
      </div>
    </AppCard>
  );
}
