import QRCode from "qrcode";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import { encodeCode128B } from "./code128";
import { NFC_FONT_PRESETS } from "./nfc-font-presets.utils";
import { solveCr80BackLayout, type Cr80Dims } from "./nfc-layout-solver.utils";
import { ensurePublicNfcUrl } from "./nfc-origin.utils";
import type { ResolvedCardSurfaceTokens } from "./nfc-surface-style.utils";
import { escapeXml } from "./nfc-svg-palette.utils";

/** Builds pure vector back-face SVG markup with dynamic QR scale, barcode safe bounds, and custom scan prompt. */
export async function buildBackBodySvg(
  card: NfcCardConfigDTO,
  tokens: ResolvedCardSurfaceTokens,
  dims: Cr80Dims
): Promise<string> {
  const { trimX, trimY, trimW, trimH } = dims;
  const { design, back: palette } = tokens;
  const layout = solveCr80BackLayout(card, design, dims);
  const fontSpec = NFC_FONT_PRESETS[design.fontFamily] || NFC_FONT_PRESETS.cairo;
  const safeFont = escapeXml(fontSpec.svgStack);

  let qrVector = "";
  if (card.showQrOnBack && layout.qrBoxSize > 0) {
    const qrRaw = await QRCode.toString(ensurePublicNfcUrl(card.qrScanUrl), {
      type: "svg",
      margin: 1,
      width: 240,
      color: { dark: card.qrForeground || "#0f172a", light: card.qrBackground || "#ffffff" },
      errorCorrectionLevel: "Q",
    });
    const m = qrRaw.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/i);
    qrVector = `<rect x="${layout.qrX}" y="${layout.qrY}" width="${layout.qrBoxSize}" height="${layout.qrBoxSize}" rx="20" fill="${escapeXml(card.qrBackground || "#ffffff")}" /><svg x="${layout.qrX + 14}" y="${layout.qrY + 14}" width="${layout.qrBoxSize - 28}" height="${layout.qrBoxSize - 28}" viewBox="${escapeXml(m ? m[1] : "0 0 240 240")}">${m ? m[2] : ""}</svg>`;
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
      if (i % 2 === 0) bars.push(`<rect x="${bx}" y="6" width="${w}" height="${layout.barcodeHeight}" fill="#0f172a"/>`);
      bx += w;
    }
    const boxH = 118;
    barcodeVector = `<rect x="${layout.barcodeX}" y="${layout.barcodeY}" width="${layout.barcodeW}" height="${boxH}" rx="14" fill="#ffffff"/><svg x="${layout.barcodeX + 12}" y="${layout.barcodeY + 10}" width="${layout.barcodeW - 24}" height="${boxH - 20}" viewBox="0 0 ${totalUnits} 82">${bars.join("")}<text x="${totalUnits / 2}" y="74" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a" letter-spacing="1.5">${escapeXml(bcText)}</text></svg>`;
  }

  const promptText = escapeXml((design.backPrompt || "امسح الكود أو قرّب البطاقة").slice(0, 60));
  const footerBrand = design.showBrandLogo
    ? `<text x="${trimX + layout.pad}" y="${trimY + trimH - layout.pad}" font-family="${safeFont}" font-size="20" font-weight="700" letter-spacing="1.5" fill="${escapeXml(palette.mutedColor)}">AN LINKS SMART NFC</text>`
    : "";
  const footerHandle = design.showCardDomain
    ? `<text x="${trimX + trimW - layout.pad}" y="${trimY + trimH - layout.pad}" text-anchor="end" font-family="monospace" font-size="20" fill="${escapeXml(palette.mutedColor)}">${escapeXml(`@${card.username}`)}</text>`
    : "";

  return `<text x="${trimX + layout.pad}" y="${trimY + layout.pad + 14}" font-family="monospace" font-size="20" font-weight="700" fill="${escapeXml(palette.mutedColor)}">${escapeXml(card.cardCode)}</text><text x="${trimX + trimW - layout.pad}" y="${trimY + layout.pad + 14}" text-anchor="end" font-family="${safeFont}" font-size="20" font-weight="600" fill="${escapeXml(palette.mutedColor)}">${promptText}</text>${qrVector}${barcodeVector}${footerBrand}${footerHandle}`;
}
