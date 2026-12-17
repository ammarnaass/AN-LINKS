"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO, NfcMaterialOption, NfcCardShapeOption } from "../types/nfc.types";
import { PrintPaperSize, PrintSide } from "../types/nfc-print.types";
import { resolveCardSurfaceTokens } from "../utils/nfc-surface-style.utils";
import { CardFrontFace } from "./CardFrontFace";
import { CardBackFace } from "./CardBackFace";

interface NfcPrintSheetProps {
  card: NfcCardConfigDTO;
  material: NfcMaterialOption;
  shape: NfcCardShapeOption;
  qrMarkup: string;
  barcodeSvg: string;
  side: PrintSide;
  includeCropMarks: boolean;
  includeBleed: boolean;
  paperSize?: PrintPaperSize;
}

export function NfcPrintSheet({
  card,
  material,
  shape,
  qrMarkup,
  barcodeSvg,
  side,
  includeCropMarks,
  includeBleed,
  paperSize = "A4",
}: NfcPrintSheetProps) {
  const { t } = useTranslation();
  const isVertical = card.orientation === "vertical";
  const surface = resolveCardSurfaceTokens(card);
  const frontStyle = surface.front.isOverridden
    ? { background: surface.front.cssBackground, color: surface.front.textColor }
    : undefined;
  const backStyle = surface.back.isOverridden
    ? { background: surface.back.cssBackground, color: surface.back.textColor }
    : undefined;

  const cardDimensionsClass = isVertical
    ? "w-[53.98mm] h-[85.60mm]"
    : "w-[85.60mm] h-[53.98mm]";

  const dimensionLabel = isVertical ? "53.98mm × 85.60mm" : "85.6mm × 53.98mm";
  const pageRule =
    paperSize === "Letter"
      ? "letter portrait"
      : paperSize === "card-only"
        ? isVertical
          ? "60mm 92mm"
          : "92mm 60mm"
        : "A4 portrait";

  const renderCropMarks = () => {
    if (!includeCropMarks) return null;
    return (
      <div className="pointer-events-none absolute -inset-3 block" aria-hidden="true">
        <div className="absolute top-0 start-3 w-3 h-[0.5px] bg-slate-900" />
        <div className="absolute top-3 start-0 h-3 w-[0.5px] bg-slate-900" />
        <div className="absolute top-0 end-3 w-3 h-[0.5px] bg-slate-900" />
        <div className="absolute top-3 end-0 h-3 w-[0.5px] bg-slate-900" />
        <div className="absolute bottom-0 start-3 w-3 h-[0.5px] bg-slate-900" />
        <div className="absolute bottom-3 start-0 h-3 w-[0.5px] bg-slate-900" />
        <div className="absolute bottom-0 end-3 w-3 h-[0.5px] bg-slate-900" />
        <div className="absolute bottom-3 end-0 h-3 w-[0.5px] bg-slate-900" />
      </div>
    );
  };

  return (
    <div
      id="nfc-print-sheet-root"
      className="p-6 bg-white text-slate-900 rounded-2xl flex flex-wrap items-center justify-center gap-8 print:p-0 print:m-0 print:gap-6 print:bg-white"
    >
      {(side === "front" || side === "both") && (
        <div className="flex flex-col items-center">
          <div className={`relative ${includeBleed ? "p-[3mm]" : "p-2"}`}>
            {renderCropMarks()}
            <div
              id="nfc-card-print-front"
              style={frontStyle}
              className={`relative ${includeBleed ? "rounded-none" : shape.radiusClass} border shadow-lg print:shadow-none overflow-hidden flex flex-col justify-between ${
                surface.front.isOverridden ? "" : `${material.bgClass} ${material.textClass}`
              } ${material.borderClass} ${cardDimensionsClass} ${
                includeBleed ? "ring-1 ring-dashed ring-slate-400" : ""
              }`}
            >
              <CardFrontFace card={card} material={material} isVertical={isVertical} />
            </div>
          </div>
          <div className="text-center text-[10px] font-mono text-slate-500 mt-2 print:hidden">
            {t("nfcStudio.sheetFrontLabel", { dims: dimensionLabel })}
          </div>
        </div>
      )}

      {(side === "back" || side === "both") && (
        <div className="flex flex-col items-center">
          <div className={`relative ${includeBleed ? "p-[3mm]" : "p-2"}`}>
            {renderCropMarks()}
            <div
              id="nfc-card-print-back"
              style={backStyle}
              className={`relative ${includeBleed ? "rounded-none" : shape.radiusClass} border shadow-lg print:shadow-none overflow-hidden flex flex-col justify-between ${
                surface.back.isOverridden ? "" : `${material.bgClass} ${material.textClass}`
              } ${material.borderClass} ${cardDimensionsClass} ${
                includeBleed ? "ring-1 ring-dashed ring-slate-400" : ""
              }`}
            >
              <CardBackFace
                card={card}
                material={material}
                qrMarkup={qrMarkup}
                barcodeSvg={barcodeSvg}
                isVertical={isVertical}
              />
            </div>
          </div>
          <div className="text-center text-[10px] font-mono text-slate-500 mt-2 print:hidden">
            {t("nfcStudio.sheetBackLabel")}
          </div>
        </div>
      )}

      <style>{`
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #nfc-print-sheet-root,
          #nfc-print-sheet-root * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #nfc-print-sheet-root {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            padding: 8mm !important;
            background: white !important;
            box-shadow: none !important;
          }
          @page {
            size: ${pageRule};
            margin: 8mm;
          }
        }
      `}</style>
    </div>
  );
}
