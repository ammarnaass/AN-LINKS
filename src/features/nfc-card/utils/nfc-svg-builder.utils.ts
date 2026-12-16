import QRCode from "qrcode";
import { NfcCardConfigDTO } from "../types/nfc.types";
import { encodeCode128B } from "./code128";
import { ensurePublicNfcUrl } from "./nfc-origin.utils";
import {
  buildPatternSvg,
  escapeXml,
  getMaterialPalette,
  getPrintExportPixelDimensions,
  resolveDisplayDomain,
  type MaterialRenderPalette,
  type NfcExportOptions,
} from "./nfc-svg-palette.utils";

export { getPrintExportPixelDimensions, type NfcExportOptions };

function buildFrontBodySvg(
  card: NfcCardConfigDTO,
  palette: MaterialRenderPalette,
  accent: string,
  dims: ReturnType<typeof getPrintExportPixelDimensions>,
  embeddedAvatarDataUrl?: string | null
): string {
  const { trimX, trimY, trimW, trimH } = dims;
  const isVertical = card.orientation === "vertical";
  const pad = 54;
  const safeTitle = escapeXml((card.cardTitle || card.username).slice(0, 48));
  const safeSubtitle = escapeXml((card.cardSubtitle || "").slice(0, 80));
  const safeDomain = escapeXml(resolveDisplayDomain(card));
  const initialLetter = escapeXml((card.cardTitle || card.username || "A").slice(0, 1).toUpperCase());

  const chipSvg = card.cardPattern === "chip" ? `<rect x="${trimX + trimW - pad - 76}" y="${trimY + pad - 4}" width="72" height="52" rx="10" fill="url(#chipGrad)" stroke="#b45309" stroke-width="1.5"/>` : "";
  const chipDefs = card.cardPattern === "chip" ? `<defs><linearGradient id="chipGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>` : "";
  const nfcCx = card.cardPattern === "chip" ? trimX + trimW - pad - 110 : trimX + trimW - pad - 24;
  const nfcCy = trimY + pad + 20;
  const nfcIconSvg = card.showNfcIcon
    ? `<g stroke="${escapeXml(accent)}" stroke-width="3.2" fill="none" stroke-linecap="round" opacity="0.88"><path d="M ${nfcCx - 6} ${nfcCy - 8} a 12 12 0 0 1 0 16"/><path d="M ${nfcCx + 2} ${nfcCy - 14} a 20 20 0 0 1 0 28"/><path d="M ${nfcCx + 10} ${nfcCy - 20} a 28 28 0 0 1 0 40"/></g>`
    : "";

  const avatarSize = 124;
  const avatarX = isVertical ? Math.round(trimX + (trimW - avatarSize) / 2) : trimX + trimW - pad - avatarSize;
  const avatarY = isVertical ? Math.round(trimY + trimH * 0.28) : Math.round(trimY + (trimH - avatarSize) / 2);
  let avatarSvg = "";
  if (card.showAvatar) {
    avatarSvg = embeddedAvatarDataUrl
      ? `<defs><clipPath id="avClip"><rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28"/></clipPath></defs><image href="${escapeXml(embeddedAvatarDataUrl)}" x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/><rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28" fill="none" stroke="${escapeXml(accent)}" stroke-width="4"/>`
      : `<rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="28" fill="rgba(255,255,255,0.1)" stroke="${escapeXml(accent)}" stroke-width="4"/><text x="${avatarX + avatarSize / 2}" y="${avatarY + avatarSize / 2 + 12}" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="44" font-weight="900" fill="${escapeXml(palette.text)}">${initialLetter}</text>`;
  }

  const textX = isVertical ? Math.round(trimX + trimW / 2) : card.showAvatar ? trimX + trimW - pad - avatarSize - 32 : trimX + trimW - pad;
  const textAnchor = isVertical ? "middle" : "end";
  const titleY = isVertical ? (card.showAvatar ? avatarY + avatarSize + 62 : Math.round(trimY + trimH * 0.48)) : Math.round(trimY + trimH / 2 - 4);
  return `${chipDefs}<circle cx="${trimX + pad + 10}" cy="${trimY + pad + 12}" r="10" fill="${escapeXml(accent)}"/><text x="${trimX + pad + 32}" y="${trimY + pad + 20}" font-family="Cairo, Arial, sans-serif" font-size="24" font-weight="900" letter-spacing="3" fill="${escapeXml(palette.text)}">AN LINKS</text>${chipSvg}${nfcIconSvg}${avatarSvg}<text x="${textX}" y="${titleY}" text-anchor="${textAnchor}" font-family="Cairo, Arial, sans-serif" font-size="${isVertical ? 36 : 40}" font-weight="900" fill="${escapeXml(palette.text)}">${safeTitle}</text>${safeSubtitle ? `<text x="${textX}" y="${titleY + 42}" text-anchor="${textAnchor}" font-family="Cairo, Arial, sans-serif" font-size="24" font-weight="600" fill="${escapeXml(palette.muted)}">${safeSubtitle}</text>` : ""}<text x="${trimX + pad}" y="${trimY + trimH - pad}" font-family="monospace" font-size="22" font-weight="600" fill="${escapeXml(palette.muted)}">${safeDomain}</text>`;
}

async function buildBackBodySvg(card: NfcCardConfigDTO, palette: MaterialRenderPalette, dims: ReturnType<typeof getPrintExportPixelDimensions>): Promise<string> {
  const { trimX, trimY, trimW, trimH } = dims;
  const isVertical = card.orientation === "vertical";
  const pad = 54;
  let qrVector = "";
  if (card.showQrOnBack) {
    const qrRaw = await QRCode.toString(ensurePublicNfcUrl(card.qrScanUrl), {
      type: "svg", margin: 1, width: 240,
      color: { dark: card.qrForeground || "#0f172a", light: card.qrBackground || "#ffffff" },
      errorCorrectionLevel: "Q",
    });
    const m = qrRaw.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/i);
    const qrBoxSize = isVertical ? 260 : 250;
    const qrX = isVertical ? Math.round(trimX + (trimW - qrBoxSize) / 2) : trimX + pad + 20;
    const qrY = isVertical ? Math.round(trimY + trimH * 0.22) : Math.round(trimY + (trimH - qrBoxSize) / 2);
    qrVector = `<rect x="${qrX}" y="${qrY}" width="${qrBoxSize}" height="${qrBoxSize}" rx="20" fill="${escapeXml(card.qrBackground || "#ffffff")}" /><svg x="${qrX + 14}" y="${qrY + 14}" width="${qrBoxSize - 28}" height="${qrBoxSize - 28}" viewBox="${escapeXml(m ? m[1] : "0 0 240 240")}">${m ? m[2] : ""}</svg>`;
  }

  let barcodeVector = "";
  if (card.showBarcodeOnBack) {
    const { text: bcText, pattern } = encodeCode128B(card.barcodeValue || `AN-${card.username.toUpperCase()}`);
    const quietZone = 8;
    const totalUnits = pattern.split("").reduce((s, c) => s + Number(c), 0) + quietZone * 2;
    let bx = quietZone;
    const bars: string[] = [];
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]);
      if (i % 2 === 0) bars.push(`<rect x="${bx}" y="6" width="${w}" height="52" fill="#0f172a"/>`);
      bx += w;
    }
    const boxW = isVertical ? 460 : 480;
    const boxH = 128;
    const boxX = isVertical ? Math.round(trimX + (trimW - boxW) / 2) : card.showQrOnBack ? trimX + trimW - pad - boxW : Math.round(trimX + (trimW - boxW) / 2);
    const boxY = isVertical ? (card.showQrOnBack ? Math.round(trimY + trimH * 0.62) : Math.round(trimY + (trimH - boxH) / 2)) : Math.round(trimY + (trimH - boxH) / 2);
    barcodeVector = `<rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="14" fill="#ffffff"/><svg x="${boxX + 12}" y="${boxY + 10}" width="${boxW - 24}" height="${boxH - 20}" viewBox="0 0 ${totalUnits} 82">${bars.join("")}<text x="${totalUnits / 2}" y="74" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a" letter-spacing="1.5">${escapeXml(bcText)}</text></svg>`;
  }

  return `<text x="${trimX + pad}" y="${trimY + pad + 14}" font-family="monospace" font-size="20" font-weight="700" fill="${escapeXml(palette.muted)}">${escapeXml(card.cardCode)}</text><text x="${trimX + trimW - pad}" y="${trimY + pad + 14}" text-anchor="end" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="600" fill="${escapeXml(palette.muted)}">امسح الكود أو قرّب البطاقة</text>${qrVector}${barcodeVector}<text x="${trimX + pad}" y="${trimY + trimH - pad}" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="1.5" fill="${escapeXml(palette.muted)}">AN LINKS SMART NFC</text><text x="${trimX + trimW - pad}" y="${trimY + trimH - pad}" text-anchor="end" font-family="monospace" font-size="20" fill="${escapeXml(palette.muted)}">${escapeXml(`@${card.username}`)}</text>`;
}

/**
 * Generates a pure vector SVG (zero <foreignObject>) ready for print RIP tools & CorelDRAW/Illustrator.
 */
export async function buildNfcCardVectorSvg(
  card: NfcCardConfigDTO,
  side: "front" | "back",
  options: NfcExportOptions & { embeddedAvatarDataUrl?: string | null } = {}
): Promise<string> {
  const dims = getPrintExportPixelDimensions(card.orientation, options);
  const palette = getMaterialPalette(card);
  const accent = card.accentColor || "#4edea3";
  const { trimW, trimH, artW, artH, cropMargin, totalW, totalH, trimX, trimY } = dims;
  const patternSvg = buildPatternSvg(card, accent, cropMargin, cropMargin, artW, artH, trimY, trimH);
  const bodySvg = side === "front" ? buildFrontBodySvg(card, palette, accent, dims, options.embeddedAvatarDataUrl) : await buildBackBodySvg(card, palette, dims);
  const cropMarksSvg = options.includeCropMarks
    ? `<g stroke="#000000" stroke-width="1.5"><line x1="${trimX}" y1="4" x2="${trimX}" y2="${Math.max(4, trimY - 8)}"/><line x1="4" y1="${trimY}" x2="${Math.max(4, trimX - 8)}" y2="${trimY}"/><line x1="${trimX + trimW}" y1="4" x2="${trimX + trimW}" y2="${Math.max(4, trimY - 8)}"/><line x1="${trimX + trimW + 8}" y1="${trimY}" x2="${totalW - 4}" y2="${trimY}"/><line x1="${trimX}" y1="${trimY + trimH + 8}" x2="${trimX}" y2="${totalH - 4}"/><line x1="4" y1="${trimY + trimH}" x2="${Math.max(4, trimX - 8)}" y2="${trimY + trimH}"/><line x1="${trimX + trimW}" y1="${trimY + trimH + 8}" x2="${trimX + trimW}" y2="${totalH - 4}"/><line x1="${trimX + trimW + 8}" y1="${trimY + trimH}" x2="${totalW - 4}" y2="${trimY + trimH}"/></g>`
    : "";
  const bleedGuideSvg = options.includeBleed
    ? `<rect x="${trimX}" y="${trimY}" width="${trimW}" height="${trimH}" fill="none" stroke="rgba(148,163,184,0.45)" stroke-dasharray="8 6" stroke-width="1.5"/>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    <linearGradient id="cardBgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${escapeXml(palette.gradStart)}"/>
      <stop offset="50%" stop-color="${escapeXml(palette.gradMid)}"/>
      <stop offset="100%" stop-color="${escapeXml(palette.gradEnd)}"/>
    </linearGradient>
    <clipPath id="artClip"><rect x="${cropMargin}" y="${cropMargin}" width="${artW}" height="${artH}"/></clipPath>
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
