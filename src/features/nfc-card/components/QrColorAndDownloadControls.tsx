"use client";

import React from "react";
import { Download } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";
import type { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { downloadBlob } from "../utils/nfc-canvas-export.utils";

interface QrColorAndDownloadControlsProps {
  card: NfcCardConfigDTO;
  qrSvg: string;
  qrPng: string;
  onPatch: (patch: UpdateNfcCardInput) => void;
}

export function QrColorAndDownloadControls({
  card,
  qrSvg,
  qrPng,
  onPatch,
}: QrColorAndDownloadControlsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div
        className="w-40 h-40 rounded-2xl border border-outline-variant/30 p-3 shadow-md shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
        style={{ backgroundColor: card.qrBackground }}
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />

      <div className="flex-1 w-full space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.qrForeground")}</span>
            <input
              type="color"
              value={card.qrForeground}
              onChange={(e) => onPatch({ qrForeground: e.target.value })}
              className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
          <label className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.qrBackground")}</span>
            <input
              type="color"
              value={card.qrBackground}
              onChange={(e) => onPatch({ qrBackground: e.target.value })}
              className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={qrPng}
            download={`${card.username}-qr.png`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-sm hover:opacity-90 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t("nfcStudio.downloadPng")}</span>
          </a>
          <AppButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadBlob(qrSvg, `${card.username}-qr.svg`, "image/svg+xml")}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            {t("nfcStudio.downloadSvgPrint")}
          </AppButton>
        </div>
      </div>
    </div>
  );
}
