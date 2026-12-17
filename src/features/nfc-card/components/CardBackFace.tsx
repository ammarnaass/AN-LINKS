"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO, NfcMaterialOption } from "../types/nfc.types";
import { NFC_FONT_PRESETS } from "../utils/nfc-font-presets.utils";
import { getDomQrSizePx } from "../utils/nfc-layout-solver.utils";
import { resolveCardSurfaceTokens } from "../utils/nfc-surface-style.utils";
import { CardPatternOverlay } from "./CardPatternOverlay";

interface CardBackFaceProps {
  card: NfcCardConfigDTO;
  material: NfcMaterialOption;
  qrMarkup: string;
  barcodeSvg: string;
  isVertical?: boolean;
}

export function CardBackFace({
  card,
  material,
  qrMarkup,
  barcodeSvg,
  isVertical = false,
}: CardBackFaceProps) {
  const { t } = useTranslation();
  const { design, back: faceStyle, patternOpacity } = resolveCardSurfaceTokens(card);
  const fontSpec = NFC_FONT_PRESETS[design.fontFamily] || NFC_FONT_PRESETS.cairo;
  const qrPx = getDomQrSizePx(design.qrSize);
  const mutedStyle = faceStyle.isOverridden ? { color: faceStyle.mutedColor } : undefined;
  const mutedClass = faceStyle.isOverridden ? "" : material.mutedClass;
  const promptText = design.backPrompt || t("nfcStudio.backScanPrompt");

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between p-5 select-none overflow-hidden"
      style={{ fontFamily: fontSpec.domStack }}
    >
      <CardPatternOverlay
        pattern={card.cardPattern}
        accent={card.accentColor}
        isVertical={isVertical}
        opacity={patternOpacity}
      />

      {/* Top Header */}
      <div
        className={`relative z-10 flex items-center justify-between text-[10px] opacity-85 ${mutedClass}`}
        style={mutedStyle}
      >
        <span className="font-mono font-bold" dir="ltr">{card.cardCode}</span>
        <span className="truncate max-w-[65%]">{promptText}</span>
      </div>

      {/* QR & Barcode Section */}
      <div
        className={`relative z-10 flex-1 flex ${
          isVertical ? "flex-col justify-center items-center" : "items-center justify-between"
        } gap-3 my-auto`}
      >
        {card.showQrOnBack && (
          <div
            className="rounded-xl p-1.5 shadow-md shrink-0 mx-auto [&>svg]:w-full [&>svg]:h-full"
            style={{
              width: `${qrPx}px`,
              height: `${qrPx}px`,
              backgroundColor: card.qrBackground || "#ffffff",
            }}
            dangerouslySetInnerHTML={{ __html: qrMarkup }}
          />
        )}

        {card.showBarcodeOnBack && (
          <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1.5">
            <div
              className="w-full max-w-[200px] rounded-lg overflow-hidden bg-white p-1 shadow-sm [&>svg]:w-full [&>svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: barcodeSvg }}
            />
          </div>
        )}

        {!card.showQrOnBack && !card.showBarcodeOnBack && (
          <div className={`text-xs text-center w-full ${mutedClass}`} style={mutedStyle}>
            {t("nfcStudio.backHiddenMsg")}
          </div>
        )}
      </div>

      {/* Footer Branding */}
      <div
        className={`relative z-10 flex items-center justify-between text-[10px] opacity-80 ${mutedClass}`}
        style={mutedStyle}
      >
        {design.showBrandLogo ? (
          <span className="font-semibold tracking-wider">AN LINKS SMART NFC</span>
        ) : (
          <span />
        )}
        {design.showCardDomain ? (
          <span dir="ltr" className="font-mono">@{card.username}</span>
        ) : (
          <span />
        )}
      </div>

      {/* Accent Edge Line */}
      <div
        className="pointer-events-none absolute bottom-0 inset-x-0 h-1"
        style={{ backgroundColor: card.accentColor }}
      />
    </div>
  );
}
