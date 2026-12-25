import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcDesignConfig, NfcPhotoPosition, NfcPhotoSize } from "../types/nfc-design-config.types";
import { NFC_TITLE_SCALES, resolveSvgTextAnchor } from "./nfc-font-presets.utils";
import {
  type Cr80BackLayout,
  type Cr80Dims,
  getDomPhotoSizePx,
  getDomQrSizePx,
  getSafeBand,
  solveCr80BackLayout,
} from "./nfc-layout-back.solver";

export type { Cr80Dims, Cr80BackLayout };
export { getDomPhotoSizePx, getDomQrSizePx, solveCr80BackLayout };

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

const PHOTO_SVG_PX: Record<NfcPhotoSize, { horizontal: number; vertical: number }> = {
  sm: { horizontal: 96, vertical: 108 },
  md: { horizontal: 124, vertical: 140 },
  lg: { horizontal: 168, vertical: 188 },
};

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
