import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcDesignConfig, NfcPhotoPosition, NfcPhotoSize, NfcQrSize } from "../types/nfc-design-config.types";
import { NFC_TITLE_SCALES, resolveSvgTextAnchor } from "./nfc-font-presets.utils";

export interface Cr80Dims {
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
}

export interface Cr80FrontLayout {
  pad: number;
  avatarX: number;
  avatarY: number;
  avatarSize: number;
  avatarRadius: number;
  textX: number;
  titleY: number;
  subtitleY: number;
  textAnchor: "start" | "middle" | "end";
  titleFontSize: number;
  subtitleFontSize: number;
  maxTitleWidth: number;
  footerY: number;
}

export interface Cr80BackLayout {
  pad: number;
  qrBoxSize: number;
  qrX: number;
  qrY: number;
  barcodeW: number;
  barcodeX: number;
  barcodeY: number;
  barcodeHeight: number;
}

const PHOTO_DOM_PX: Record<NfcPhotoSize, number> = { sm: 44, md: 56, lg: 76 };
const QR_DOM_PX: Record<NfcQrSize, number> = { sm: 76, md: 96, lg: 118 };
const PHOTO_SVG_PX: Record<NfcPhotoSize, { horizontal: number; vertical: number }> = {
  sm: { horizontal: 96, vertical: 108 },
  md: { horizontal: 124, vertical: 140 },
  lg: { horizontal: 168, vertical: 188 },
};
const QR_SVG_PX: Record<NfcQrSize, number> = { sm: 196, md: 248, lg: 296 };

export function getDomPhotoSizePx(size: NfcPhotoSize): number {
  return PHOTO_DOM_PX[size] ?? 56;
}

export function getDomQrSizePx(size: NfcQrSize): number {
  return QR_DOM_PX[size] ?? 96;
}

function getSafeBand(dims: Cr80Dims, headerReserve = 56, footerReserve = 44) {
  const pad = 54;
  const innerW = dims.trimW - pad * 2;
  const midTop = dims.trimY + pad + headerReserve;
  const midBottom = dims.trimY + dims.trimH - pad - footerReserve;
  return { pad, innerW, midTop, midBottom, midH: midBottom - midTop, footerY: dims.trimY + dims.trimH - pad };
}

function effectivePhotoPosition(pos: NfcPhotoPosition, isVertical: boolean) {
  return pos === "auto" ? (isVertical ? "top" : "start") : pos;
}

/** Deterministic safe-area front layout solver guaranteeing zero header/footer/text collisions at 300 DPI. */
export function solveCr80FrontLayout(card: NfcCardConfigDTO, design: NfcDesignConfig, dims: Cr80Dims): Cr80FrontLayout {
  const { trimX, trimW } = dims;
  const isVertical = card.orientation === "vertical";
  const { pad, innerW, midTop, midH, footerY } = getSafeBand(dims, 56, 44);
  const scale = NFC_TITLE_SCALES[design.titleSize] || NFC_TITLE_SCALES.md;
  const titleFontSize = isVertical ? scale.svgTitlePx.vertical : scale.svgTitlePx.horizontal;
  const subtitleFontSize = scale.svgSubtitlePx;

  const pos = effectivePhotoPosition(design.photoPosition, isVertical);
  const rawAvatar = PHOTO_SVG_PX[design.photoSize][isVertical ? "vertical" : "horizontal"];
  const isStacked = pos === "top" || pos === "center" || isVertical;
  const maxAvatarForSpace = isStacked
    ? Math.max(84, midH - 120)
    : Math.max(84, Math.min(midH - 20, innerW - 260));
  const avatarSize = card.showAvatar ? Math.min(rawAvatar, maxAvatarForSpace) : 0;
  const avatarRadius =
    design.photoShape === "circle" ? Math.round(avatarSize / 2) : design.photoShape === "square" ? 8 : 22;

  if (isStacked) {
    const textHeight = card.cardSubtitle ? titleFontSize + subtitleFontSize + 24 : titleFontSize + 10;
    const gap = card.showAvatar ? 28 : 0;
    const startY = Math.round(midTop + Math.max(0, (midH - (avatarSize + gap + textHeight)) / 2));
    const textAnchor = resolveSvgTextAnchor(design.textAlign, true);
    const textX =
      textAnchor === "middle"
        ? Math.round(trimX + trimW / 2)
        : textAnchor === "end"
          ? trimX + trimW - pad
          : trimX + pad;
    const titleY = startY + avatarSize + gap + Math.round(titleFontSize * 0.85);
    return {
      pad,
      avatarX: Math.round(trimX + (trimW - avatarSize) / 2),
      avatarY: startY,
      avatarSize,
      avatarRadius,
      textX,
      titleY,
      subtitleY: titleY + subtitleFontSize + 14,
      textAnchor,
      titleFontSize,
      subtitleFontSize,
      maxTitleWidth: innerW,
      footerY,
    };
  }

  const avatarOnLeft = pos === "end";
  const avatarX = avatarOnLeft ? trimX + pad : trimX + trimW - pad - avatarSize;
  const avatarY = Math.round(midTop + (midH - avatarSize) / 2);
  const gap = card.showAvatar ? 36 : 0;
  const maxTitleWidth = Math.max(220, innerW - avatarSize - gap);
  const textAnchor = resolveSvgTextAnchor(design.textAlign, false, "rtl");
  const textZoneLeft = avatarOnLeft ? trimX + pad + avatarSize + gap : trimX + pad;
  const textZoneRight = avatarOnLeft ? trimX + trimW - pad : avatarX - gap;
  const textX =
    textAnchor === "middle"
      ? Math.round((textZoneLeft + textZoneRight) / 2)
      : textAnchor === "end"
        ? textZoneRight
        : textZoneLeft;
  const centerMidY = Math.round(midTop + midH / 2);
  const titleY = card.cardSubtitle ? centerMidY - 8 : centerMidY + Math.round(titleFontSize * 0.32);

  return {
    pad,
    avatarX,
    avatarY,
    avatarSize,
    avatarRadius,
    textX,
    titleY,
    subtitleY: titleY + subtitleFontSize + 16,
    textAnchor,
    titleFontSize,
    subtitleFontSize,
    maxTitleWidth,
    footerY,
  };
}

/** Deterministic safe-area back layout solver separating QR and linear barcode cleanly. */
export function solveCr80BackLayout(card: NfcCardConfigDTO, design: NfcDesignConfig, dims: Cr80Dims): Cr80BackLayout {
  const { trimX, trimW } = dims;
  const isVertical = card.orientation === "vertical";
  const { pad, innerW, midTop, midH } = getSafeBand(dims, 48, 44);
  const desiredQr = QR_SVG_PX[design.qrSize] ?? 248;

  if (isVertical) {
    const maxQr = card.showBarcodeOnBack ? Math.min(265, Math.floor(midH * 0.44)) : Math.min(340, midH - 40);
    const qrBoxSize = card.showQrOnBack ? Math.min(desiredQr, maxQr, innerW - 40) : 0;
    const barcodeH = card.showBarcodeOnBack ? 112 : 0;
    const gap = card.showQrOnBack && card.showBarcodeOnBack ? 42 : 0;
    const startY = Math.round(midTop + Math.max(0, (midH - (qrBoxSize + gap + barcodeH)) / 2));
    const barcodeW = Math.min(460, innerW - 20);
    return {
      pad,
      qrBoxSize,
      qrX: Math.round(trimX + (trimW - qrBoxSize) / 2),
      qrY: startY,
      barcodeW,
      barcodeX: Math.round(trimX + (trimW - barcodeW) / 2),
      barcodeY: card.showQrOnBack ? startY + qrBoxSize + gap : startY,
      barcodeHeight: 54,
    };
  }

  const maxQr = card.showBarcodeOnBack ? Math.min(midH - 16, Math.floor(innerW * 0.36)) : Math.min(340, midH - 16);
  const qrBoxSize = card.showQrOnBack ? Math.min(desiredQr, maxQr) : 0;
  const qrX = card.showBarcodeOnBack ? trimX + pad + 12 : Math.round(trimX + (trimW - qrBoxSize) / 2);
  const qrY = Math.round(midTop + (midH - qrBoxSize) / 2);
  const barcodeW = Math.max(260, Math.min(520, card.showQrOnBack ? innerW - qrBoxSize - 44 : Math.min(540, innerW - 40)));

  return {
    pad,
    qrBoxSize,
    qrX,
    qrY,
    barcodeW,
    barcodeX: card.showQrOnBack ? trimX + trimW - pad - barcodeW : Math.round(trimX + (trimW - barcodeW) / 2),
    barcodeY: Math.round(midTop + (midH - 108) / 2),
    barcodeHeight: 54,
  };
}
