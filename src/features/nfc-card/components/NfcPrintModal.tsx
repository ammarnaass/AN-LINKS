"use client";

import React, { useState, useMemo } from "react";
import { Printer, Download, X, FileCode, CheckCircle2, AlertCircle } from "lucide-react";
import { AppButton } from "@/shared/ui";
import { NfcCardConfigDTO, NFC_CARD_MATERIALS, NFC_CARD_SHAPES } from "../types/nfc.types";
import { PrintPaperSize, PrintSide } from "../types/nfc-print.types";
import { generateCode128Svg } from "../utils/code128";
import {
  triggerCardPrint,
  exportNfcCardToHighResPng,
  exportNfcCardToSvg,
} from "../utils/nfc-canvas-export.utils";
import { NfcPrintSheet } from "./NfcPrintSheet";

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
  const [side, setSide] = useState<PrintSide>("both");
  const [paperSize, setPaperSize] = useState<PrintPaperSize>("A4");
  const [includeCropMarks, setIncludeCropMarks] = useState(true);
  const [includeBleed, setIncludeBleed] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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

  const qrMarkup = liveQrSvg || card.qrSvgMarkup;

  if (!isOpen) return null;

  const isVertical = card.orientation === "vertical";
  const dimensionSummary = isVertical ? "53.98mm × 85.60mm" : "85.6mm × 53.98mm";
  const bleedPixelSummary = includeBleed
    ? isVertical
      ? "709 × 1082 px (مع تسييل 3mm)"
      : "1082 × 709 px (مع تسييل 3mm)"
    : isVertical
      ? "638 × 1011 px"
      : "1011 × 638 px";

  const handleExportPng = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const opts = { includeBleed, includeCropMarks };
      if (side === "front" || side === "both") {
        const resFront = await exportNfcCardToHighResPng(
          card,
          "front",
          `${card.username}-card-front-300dpi.png`,
          opts
        );
        if (!resFront.ok) {
          setExportError(resFront.error || "تعذر تصدير الوجه الأمامي بصيغة PNG");
          return;
        }
      }
      if (side === "both") {
        await new Promise((r) => setTimeout(r, 250));
      }
      if (side === "back" || side === "both") {
        const resBack = await exportNfcCardToHighResPng(
          card,
          "back",
          `${card.username}-card-back-300dpi.png`,
          opts
        );
        if (!resBack.ok) {
          setExportError(resBack.error || "تعذر تصدير الوجه الخلفي بصيغة PNG");
          return;
        }
      }
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const opts = { includeBleed, includeCropMarks };
      if (side === "front" || side === "both") {
        const resFront = await exportNfcCardToSvg(card, "front", `${card.username}-card-front.svg`, opts);
        if (!resFront.ok) {
          setExportError(resFront.error || "تعذر تصدير الوجه الأمامي بصيغة SVG");
          return;
        }
      }
      if (side === "both") {
        await new Promise((r) => setTimeout(r, 250));
      }
      if (side === "back" || side === "both") {
        const resBack = await exportNfcCardToSvg(card, "back", `${card.username}-card-back.svg`, opts);
        if (!resBack.ok) {
          setExportError(resBack.error || "تعذر تصدير الوجه الخلفي بصيغة SVG");
          return;
        }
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md overflow-y-auto print:bg-white print:p-0 print:block"
    >
      <div className="relative w-full max-w-4xl bg-surface-container-lowest rounded-3xl border border-outline-variant/30 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto print:border-0 print:shadow-none print:max-h-none print:p-0">
        <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-on-surface">
                استوديو الطباعة والتنزيل عالي الدقة (CR80)
              </h3>
              <p className="text-xs text-on-surface-variant">
                أبعاد قياسية للمطابع: {dimensionSummary} · دقة 300 DPI ({bleedPixelSummary})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الطباعة"
            className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isDirty && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-2 print:hidden">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>لديك تعديلات غير محفوظة؛ سيتم تصدير التصميم الظاهر حالياً، وتذكّر حفظ التعديلات لمزامنتها مع البطاقة.</span>
          </div>
        )}

        {exportError && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold flex items-center gap-2 print:hidden">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/20 text-xs print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-on-surface">عرض الوجه:</span>
            {(["both", "front", "back"] as PrintSide[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSide(s)}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  side === s
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {s === "both" ? "الوجهان معاً" : s === "front" ? "الأمامي" : "الخلفي"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 font-semibold text-on-surface-variant">
              <span>الورق:</span>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PrintPaperSize)}
                className="px-2 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-xs text-on-surface"
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
                <option value="card-only">مقاس البطاقة فقط</option>
              </select>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeCropMarks}
                onChange={(e) => setIncludeCropMarks(e.target.checked)}
                className="w-4 h-4 rounded text-primary border-outline-variant focus:ring-primary"
              />
              <span className="font-semibold text-on-surface-variant">علامات القص</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeBleed}
                onChange={(e) => setIncludeBleed(e.target.checked)}
                className="w-4 h-4 rounded text-primary border-outline-variant focus:ring-primary"
              />
              <span className="font-semibold text-on-surface-variant">تسييل 3mm</span>
            </label>
          </div>
        </div>

        <div className="border border-outline-variant/25 rounded-2xl overflow-hidden shadow-inner bg-slate-100 p-4 sm:p-6 flex justify-center print:border-0 print:bg-white print:p-0">
          <NfcPrintSheet
            card={card}
            material={material}
            shape={shape}
            qrMarkup={qrMarkup}
            barcodeSvg={barcodeSvg}
            side={side}
            includeCropMarks={includeCropMarks}
            includeBleed={includeBleed}
            paperSize={paperSize}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant/20 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              type="button"
              variant="primary"
              size="md"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={triggerCardPrint}
            >
              طباعة البطاقة الآن
            </AppButton>

            <AppButton
              type="button"
              variant="outline"
              size="md"
              isLoading={isExporting}
              leftIcon={
                exportSuccess ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Download className="w-4 h-4" />
              }
              onClick={() => void handleExportPng()}
            >
              {exportSuccess ? "تم التنزيل بنجاح!" : "تنزيل PNG (300 DPI)"}
            </AppButton>

            <AppButton
              type="button"
              variant="outline"
              size="md"
              disabled={isExporting}
              leftIcon={<FileCode className="w-4 h-4" />}
              onClick={() => void handleExportSvg()}
            >
              تصدير SVG متجهي
            </AppButton>
          </div>

          <AppButton type="button" variant="outline" size="md" onClick={onClose}>
            إغلاق
          </AppButton>
        </div>
      </div>
    </div>
  );
}
