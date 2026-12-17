"use client";

import React from "react";
import Image from "next/image";
import { Wifi, ShieldAlert } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { NfcCardConfigDTO, NfcMaterialOption } from "../types/nfc.types";
import { ensurePublicNfcUrl, resolvePublicAppOrigin } from "../utils/nfc-origin.utils";
import { resolveCardSurfaceTokens } from "../utils/nfc-surface-style.utils";
import {
  NFC_FONT_PRESETS,
  NFC_TITLE_SCALES,
  resolveDomTextAlignClass,
} from "../utils/nfc-font-presets.utils";
import { getDomPhotoSizePx } from "../utils/nfc-layout-solver.utils";
import { CardPatternOverlay } from "./CardPatternOverlay";

interface CardFrontFaceProps {
  card: NfcCardConfigDTO;
  material: NfcMaterialOption;
  isVertical?: boolean;
}

function getCardDisplayHost(nfcTapUrl: string): string {
  try {
    return new URL(ensurePublicNfcUrl(nfcTapUrl)).host;
  } catch {
    return new URL(resolvePublicAppOrigin([process.env.NEXT_PUBLIC_APP_URL])).host;
  }
}

export function CardFrontFace({ card, material, isVertical = false }: CardFrontFaceProps) {
  const { t } = useTranslation();
  const tokens = resolveCardSurfaceTokens(card);
  const { design, front: faceStyle, photoRadiusClass, patternOpacity, showChip, resolvedPhotoUrl } = tokens;
  const initialLetter = (card.cardTitle || card.username || "A").slice(0, 1).toUpperCase();
  const displayHost = getCardDisplayHost(card.nfcTapUrl);

  const fontSpec = NFC_FONT_PRESETS[design.fontFamily] || NFC_FONT_PRESETS.cairo;
  const scaleSpec = NFC_TITLE_SCALES[design.titleSize] || NFC_TITLE_SCALES.md;
  const photoPx = getDomPhotoSizePx(design.photoSize);

  const effectivePos =
    design.photoPosition === "auto" ? (isVertical ? "top" : "start") : design.photoPosition;
  const isStacked = effectivePos === "top" || effectivePos === "center" || isVertical;
  const layoutFlexClass = isStacked
    ? "flex-col items-center gap-3 my-auto"
    : effectivePos === "end"
      ? "flex-row-reverse items-center gap-4 my-auto"
      : "flex-row items-center gap-4 my-auto";
  const textAlignClass = resolveDomTextAlignClass(design.textAlign, isStacked);
  const mutedStyle = faceStyle.isOverridden ? { color: faceStyle.mutedColor } : undefined;
  const mutedClass = faceStyle.isOverridden ? "" : material.mutedClass;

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
      <div className="relative z-10 flex items-start justify-between gap-3">
        {design.showBrandLogo ? (
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
              style={{ backgroundColor: card.accentColor }}
            />
            <span className="text-[11px] font-black tracking-widest uppercase">AN LINKS</span>
          </div>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          {showChip && (
            <div
              className="w-8 h-6 rounded-md bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 border border-amber-700/40 shadow-inner"
              aria-label="Smart Chip"
            />
          )}
          {card.showNfcIcon && (
            <Wifi className="w-5 h-5 rotate-90 opacity-85" style={{ color: card.accentColor }} />
          )}
        </div>
      </div>

      {/* Profile / Custom Media & Identity Center */}
      <div className={`relative z-10 flex ${layoutFlexClass}`}>
        {card.showAvatar && (
          <div
            className={`${photoRadiusClass} overflow-hidden border-2 shrink-0 bg-white/10 flex items-center justify-center font-black text-lg shadow-sm`}
            style={{
              width: `${photoPx}px`,
              height: `${photoPx}px`,
              borderColor: card.accentColor,
            }}
          >
            {resolvedPhotoUrl ? (
              <Image
                unoptimized
                width={photoPx}
                height={photoPx}
                src={resolvedPhotoUrl}
                alt={card.cardTitle || card.username}
                className={`w-full h-full ${
                  design.photoFit === "contain" ? "object-contain p-1" : "object-cover"
                }`}
              />
            ) : (
              <span>{initialLetter}</span>
            )}
          </div>
        )}

        <div className={`min-w-0 flex-1 ${textAlignClass}`}>
          <h4 className={`${scaleSpec.domTitleClass} font-black leading-snug truncate`}>
            {card.cardTitle || card.username}
          </h4>
          {card.cardSubtitle && (
            <p
              className={`${scaleSpec.domSubtitleClass} mt-0.5 truncate ${mutedClass}`}
              style={mutedStyle}
            >
              {card.cardSubtitle}
            </p>
          )}
        </div>
      </div>

      {/* Footer link & status */}
      <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
        {design.showCardDomain ? (
          <span className={`font-mono ${mutedClass}`} style={mutedStyle} dir="ltr">
            {displayHost}/{card.username}
          </span>
        ) : (
          <span />
        )}
        {!card.isEnabled && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold text-[10px]">
            <ShieldAlert className="w-3 h-3" />
            <span>{t("nfcStudio.cardDisabledBadge")}</span>
          </span>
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
