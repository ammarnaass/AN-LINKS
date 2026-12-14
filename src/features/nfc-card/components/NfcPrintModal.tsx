"use client";

import React, { useId, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { NfcCardConfigDTO, NFC_CARD_MATERIALS, NFC_CARD_SHAPES } from "../types/nfc.types";
import { PrintPaperSize, PrintSide } from "../types/nfc-print.types";
import { generateCode128Svg } from "../utils/code128";
import { triggerCardPrint } from "../utils/nfc-canvas-export.utils";
import { exportNfcCardFaces } from "../utils/nfc-print-export.helper";
import { NfcPrintSheet } from "./NfcPrintSheet";
import { NfcPrintControlsBar } from "./NfcPrintControlsBar";
import { NfcPrintModalFooter } from "./NfcPrintModalFooter";
import { NfcPrintModalHeader } from "./NfcPrintModalHeader";

interface NfcPrintModalProps {
  card: NfcCardConfigDTO;
  liveQrSvg?: string;
  isOpen: boolean;
  onClose: () => void;
  isDirty?: boolean;
}

export function NfcPrintModal({
  card,
  liveQrSvg,
  isOpen,
  onClose,
  isDirty = false,
}: NfcPrintModalProps) {
  const { t, direction } = useTranslation();
  const titleId = useId();
  const [side, setSide] = useState<PrintSide>("both");
  const [paperSize, setPaperSize] = useState<PrintPaperSize>("A4");
  const [includeCropMarks, setIncludeCropMarks] = useState(true);
  const [includeBleed, setIncludeBleed] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEscapeKey(isOpen, onClose);

  const material = useMemo(
    () => NFC_CARD_MATERIALS.find((m) => m.key === card.material) || NFC_CARD_MATERIALS[0],
    [card.material]
  );
  const shape = useMemo(
    () => NFC_CARD_SHAPES.find((s) => s.key === card.cardShape) || NFC_CARD_SHAPES[0],
    [card.cardShape]
  );
  const barcodeSvg = useMemo(
    () =>
      generateCode128Svg(card.barcodeValue || `AN-${card.username.toUpperCase()}`, {
        fgColor: "#0f172a",
        bgColor: "#ffffff",
        height: 36,
        showText: true,
      }),
    [card.barcodeValue, card.username]
  );

  if (!isOpen) return null;

  const isVertical = card.orientation === "vertical";
  const dimensionSummary = isVertical ? "53.98mm × 85.60mm" : "85.6mm × 53.98mm";
  const bleedSuffix = t("nfcStudio.bleedSuffix");
  const bleedPixelSummary = includeBleed
    ? isVertical
      ? `709 × 1082 px${bleedSuffix}`
      : `1082 × 709 px${bleedSuffix}`
    : isVertical
      ? "638 × 1011 px"
      : "1011 × 638 px";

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md overflow-y-auto print:bg-white print:p-0 print:block"
    >
      <div className="relative w-full max-w-4xl bg-surface-container-lowest rounded-3xl border border-outline-variant/30 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto print:border-0 print:shadow-none print:max-h-none print:p-0">
        <NfcPrintModalHeader
          titleId={titleId}
          title={t("nfcStudio.printModalTitle")}
          subtitle={t("nfcStudio.printModalSubtitle", { dims: dimensionSummary, pixels: bleedPixelSummary })}
          closeLabel={t("nfcStudio.closePrintAria")}
          onClose={onClose}
        />

        {isDirty && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-2 print:hidden">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t("nfcStudio.dirtyPrintWarn")}</span>
          </div>
        )}

        {exportError && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold flex items-center gap-2 print:hidden">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        <NfcPrintControlsBar
          side={side}
          onSideChange={setSide}
          paperSize={paperSize}
          onPaperSizeChange={setPaperSize}
          includeCropMarks={includeCropMarks}
          onIncludeCropMarksChange={setIncludeCropMarks}
          includeBleed={includeBleed}
          onIncludeBleedChange={setIncludeBleed}
        />

        <div className="border border-outline-variant/25 rounded-2xl overflow-hidden shadow-inner bg-slate-100 p-4 sm:p-6 flex justify-center print:border-0 print:bg-white print:p-0">
          <NfcPrintSheet
            card={card}
            material={material}
            shape={shape}
            qrMarkup={liveQrSvg || card.qrSvgMarkup}
            barcodeSvg={barcodeSvg}
            side={side}
            includeCropMarks={includeCropMarks}
            includeBleed={includeBleed}
            paperSize={paperSize}
          />
        </div>

        <NfcPrintModalFooter
          isExporting={isExporting}
          exportSuccess={exportSuccess}
          onPrint={triggerCardPrint}
          onExport={(fmt) => void handleExport(fmt)}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
