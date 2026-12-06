"use client";

import React from "react";
import { Smartphone, QrCode } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";

interface NfcWriterHandoffSectionProps {
  webNfcSupported: boolean;
  nfcWriteState: "idle" | "writing" | "done" | "error";
  nfcWriteMsg: string | null;
  showMobileHandoffQr: boolean;
  handoffQrUrl: string;
  onToggleMobileHandoffQr: () => void;
  onWriteNfcTag: () => void;
}

/** Web NFC tag-writing panel with Android QR handoff fallback for unsupported browsers. */
export function NfcWriterHandoffSection({
  webNfcSupported,
  nfcWriteState,
  nfcWriteMsg,
  showMobileHandoffQr,
  handoffQrUrl,
  onToggleMobileHandoffQr,
  onWriteNfcTag,
}: NfcWriterHandoffSectionProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container border border-outline-variant/20">
        <div className="flex items-center gap-2.5 text-xs text-on-surface-variant">
          <Smartphone className="w-4 h-4 text-primary shrink-0" />
          <span>
            {webNfcSupported ? t("nfcStudio.writerSupported") : t("nfcStudio.writerUnsupported")}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!webNfcSupported && (
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleMobileHandoffQr}
              leftIcon={<QrCode className="w-3.5 h-3.5" />}
            >
              {t("nfcStudio.writerOpenAndroid")}
            </AppButton>
          )}
          <AppButton
            type="button"
            variant="primary"
            size="sm"
            disabled={!webNfcSupported || nfcWriteState === "writing"}
            onClick={onWriteNfcTag}
          >
            {nfcWriteState === "writing" ? t("nfcStudio.writerWaiting") : t("nfcStudio.writerWriteBtn")}
          </AppButton>
        </div>
      </div>

      {showMobileHandoffQr && handoffQrUrl && (
        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/25 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={handoffQrUrl} alt={t("nfcStudio.writerAndroidQrAlt")} className="w-20 h-20 rounded-lg bg-white p-1" />
          <div className="text-xs text-on-surface-variant space-y-1">
            <div className="font-bold text-on-surface">{t("nfcStudio.writerAndroidTitle")}</div>
            <p>{t("nfcStudio.writerAndroidDesc")}</p>
          </div>
        </div>
      )}

      {nfcWriteMsg && (
        <p className={`text-xs font-semibold ${nfcWriteState === "error" ? "text-error" : "text-primary"}`}>
          {nfcWriteMsg}
        </p>
      )}
    </>
  );
}
