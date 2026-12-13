"use client";

import React from "react";
import { CheckCircle2, Download, FileCode, Printer } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";

interface NfcPrintModalFooterProps {
  isExporting: boolean;
  exportSuccess: boolean;
  onPrint: () => void;
  onExport: (format: "png" | "svg") => void;
  onClose: () => void;
}

export function NfcPrintModalFooter({
  isExporting,
  exportSuccess,
  onPrint,
  onExport,
  onClose,
}: NfcPrintModalFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant/20 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <AppButton
          type="button"
          variant="primary"
          size="md"
          leftIcon={<Printer className="w-4 h-4" />}
          onClick={onPrint}
        >
          {t("nfcStudio.printNowBtn")}
        </AppButton>

        <AppButton
          type="button"
          variant="outline"
          size="md"
          isLoading={isExporting}
          leftIcon={
            exportSuccess ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Download className="w-4 h-4" />
          }
          onClick={() => onExport("png")}
        >
          {exportSuccess ? t("nfcStudio.exportSuccessBtn") : t("nfcStudio.downloadPng300Btn")}
        </AppButton>

        <AppButton
          type="button"
          variant="outline"
          size="md"
          disabled={isExporting}
          leftIcon={<FileCode className="w-4 h-4" />}
          onClick={() => onExport("svg")}
        >
          {t("nfcStudio.exportVectorSvgBtn")}
        </AppButton>
      </div>

      <AppButton type="button" variant="outline" size="md" onClick={onClose}>
        {t("common.close")}
      </AppButton>
    </div>
  );
}
