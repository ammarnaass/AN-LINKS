"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO } from "../types/nfc.types";
import { PrintSide } from "../types/nfc-print.types";
import { fetchCorsImageBlob } from "../services/nfc-card.client";
import { exportNfcCardFaces } from "../utils/nfc-print-export.helper";

/** Manages PNG/SVG print sheet export state and injects the client CORS image loader. */
export function useNfcPrintExport(
  card: NfcCardConfigDTO,
  side: PrintSide,
  includeBleed: boolean,
  includeCropMarks: boolean
) {
  const { t } = useTranslation();
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async (format: "png" | "svg") => {
    setIsExporting(true);
    setExportError(null);
    try {
      const result = await exportNfcCardFaces({
        card,
        side,
        format,
        includeBleed,
        includeCropMarks,
        fetchImageBlob: fetchCorsImageBlob,
      });
      if (!result.ok) {
        setExportError(result.error || t("nfcStudio.exportFailed"));
        return;
      }
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } finally {
      setIsExporting(false);
    }
  };

  return { isExporting, exportSuccess, exportError, handleExport };
}
