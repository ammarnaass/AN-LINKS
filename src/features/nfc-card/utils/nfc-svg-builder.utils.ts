import type { NfcCardConfigDTO } from "../types/nfc.types";
import { resolveCardSurfaceTokens } from "./nfc-surface-style.utils";
import { buildFrontBodySvg } from "./nfc-svg-front.utils";
import { buildBackBodySvg } from "./nfc-svg-back.utils";
import {
  angleToSvgLinearCoords,
  buildPatternSvg,
  escapeXml,
  getPrintExportPixelDimensions,
  type NfcExportOptions,
} from "./nfc-svg-palette.utils";

export { getPrintExportPixelDimensions, type NfcExportOptions };

/**
 * Generates a pure vector SVG (zero <foreignObject>) ready for print RIP tools & CorelDRAW/Illustrator.
 */
export async function buildNfcCardVectorSvg(
  card: NfcCardConfigDTO,
  side: "front" | "back",
  options: NfcExportOptions & { embeddedAvatarDataUrl?: string | null } = {}
): Promise<string> {
  const dims = getPrintExportPixelDimensions(card.orientation, options);
  const tokens = resolveCardSurfaceTokens(card);
  const faceTokens = side === "front" ? tokens.front : tokens.back;
  const accent = card.accentColor || "#4edea3";
  const { trimW, trimH, artW, artH, cropMargin, totalW, totalH, trimX, trimY } = dims;

  const gradCoords = angleToSvgLinearCoords(faceTokens.angle);
  const patternSvg = buildPatternSvg(
    card,
    accent,
    cropMargin,
    cropMargin,
    artW,
    artH,
    trimY,
    trimH,
    tokens.patternOpacity
  );
  const bodySvg =
    side === "front"
      ? buildFrontBodySvg(card, tokens, accent, dims, options.embeddedAvatarDataUrl)
      : await buildBackBodySvg(card, tokens, dims);

  const cropMarksSvg = options.includeCropMarks
    ? `<g stroke="#000000" stroke-width="1.5"><line x1="${trimX}" y1="4" x2="${trimX}" y2="${Math.max(4, trimY - 8)}"/><line x1="4" y1="${trimY}" x2="${Math.max(4, trimX - 8)}" y2="${trimY}"/><line x1="${trimX + trimW}" y1="4" x2="${trimX + trimW}" y2="${Math.max(4, trimY - 8)}"/><line x1="${trimX + trimW + 8}" y1="${trimY}" x2="${totalW - 4}" y2="${trimY}"/><line x1="${trimX}" y1="${trimY + trimH + 8}" x2="${trimX}" y2="${totalH - 4}"/><line x1="4" y1="${trimY + trimH}" x2="${Math.max(4, trimX - 8)}" y2="${trimY + trimH}"/><line x1="${trimX + trimW}" y1="${trimY + trimH + 8}" x2="${trimX + trimW}" y2="${totalH - 4}"/><line x1="${trimX + trimW + 8}" y1="${trimY + trimH}" x2="${totalW - 4}" y2="${trimY + trimH}"/></g>`
    : "";
  const bleedGuideSvg = options.includeBleed
    ? `<rect x="${trimX}" y="${trimY}" width="${trimW}" height="${trimH}" fill="none" stroke="rgba(148,163,184,0.45)" stroke-dasharray="8 6" stroke-width="1.5"/>`
    : "";
  const clipRx = options.includeBleed ? 0 : tokens.svgTrimRadiusPx;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    <linearGradient id="cardBgGrad" x1="${gradCoords.x1}" y1="${gradCoords.y1}" x2="${gradCoords.x2}" y2="${gradCoords.y2}">
      <stop offset="0%" stop-color="${escapeXml(faceTokens.gradStart)}"/>
      <stop offset="50%" stop-color="${escapeXml(faceTokens.gradMid)}"/>
      <stop offset="100%" stop-color="${escapeXml(faceTokens.gradEnd)}"/>
    </linearGradient>
    <clipPath id="artClip"><rect x="${cropMargin}" y="${cropMargin}" width="${artW}" height="${artH}" rx="${clipRx}"/></clipPath>
  </defs>
  ${options.includeCropMarks ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#ffffff"/>` : ""}
  <g clip-path="url(#artClip)">
    <rect x="${cropMargin}" y="${cropMargin}" width="${artW}" height="${artH}" fill="url(#cardBgGrad)"/>
    ${patternSvg}
    <rect x="${cropMargin}" y="${cropMargin + artH - 12}" width="${artW}" height="12" fill="${escapeXml(accent)}"/>
    ${bodySvg}
  </g>
  ${bleedGuideSvg}
  ${cropMarksSvg}
</svg>`;
}
