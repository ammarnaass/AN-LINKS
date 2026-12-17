import type { NfcCardConfigDTO } from "../types/nfc.types";
import { NFC_FONT_PRESETS } from "./nfc-font-presets.utils";
import { solveCr80FrontLayout, type Cr80Dims } from "./nfc-layout-solver.utils";
import type { ResolvedCardSurfaceTokens } from "./nfc-surface-style.utils";
import { escapeXml, resolveDisplayDomain } from "./nfc-svg-palette.utils";

/** Builds pure vector front-face SVG markup aligned with CR80 layout and surface tokens. */
export function buildFrontBodySvg(
  card: NfcCardConfigDTO,
  tokens: ResolvedCardSurfaceTokens,
  accent: string,
  dims: Cr80Dims,
  embeddedAvatarDataUrl?: string | null
): string {
  const { trimX, trimY, trimW } = dims;
  const { design, front: palette, showChip } = tokens;
  const layout = solveCr80FrontLayout(card, design, dims);
  const fontSpec = NFC_FONT_PRESETS[design.fontFamily] || NFC_FONT_PRESETS.cairo;
  const safeFont = escapeXml(fontSpec.svgStack);
  const safeTitle = escapeXml((card.cardTitle || card.username).slice(0, 48));
  const safeSubtitle = escapeXml((card.cardSubtitle || "").slice(0, 80));
  const safeDomain = escapeXml(resolveDisplayDomain(card));
  const initialLetter = escapeXml((card.cardTitle || card.username || "A").slice(0, 1).toUpperCase());

  const brandSvg = design.showBrandLogo
    ? `<circle cx="${trimX + layout.pad + 10}" cy="${trimY + layout.pad + 12}" r="10" fill="${escapeXml(accent)}"/><text x="${trimX + layout.pad + 32}" y="${trimY + layout.pad + 20}" font-family="${safeFont}" font-size="24" font-weight="900" letter-spacing="3" fill="${escapeXml(palette.textColor)}">AN LINKS</text>`
    : "";

  const chipDefs = showChip
    ? `<defs><linearGradient id="chipGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>`
    : "";
  const chipSvg = showChip
    ? `<rect x="${trimX + trimW - layout.pad - 76}" y="${trimY + layout.pad - 4}" width="72" height="52" rx="10" fill="url(#chipGrad)" stroke="#b45309" stroke-width="1.5"/>`
    : "";

  const nfcCx = showChip ? trimX + trimW - layout.pad - 110 : trimX + trimW - layout.pad - 24;
  const nfcCy = trimY + layout.pad + 20;
  const nfcIconSvg = card.showNfcIcon
    ? `<g stroke="${escapeXml(accent)}" stroke-width="3.2" fill="none" stroke-linecap="round" opacity="0.88"><path d="M ${nfcCx - 6} ${nfcCy - 8} a 12 12 0 0 1 0 16"/><path d="M ${nfcCx + 2} ${nfcCy - 14} a 20 20 0 0 1 0 28"/><path d="M ${nfcCx + 10} ${nfcCy - 20} a 28 28 0 0 1 0 40"/></g>`
    : "";

  let avatarSvg = "";
  if (card.showAvatar && layout.avatarSize > 0) {
    const preserveMode = design.photoFit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
    const bgFill = design.photoFit === "contain" ? "rgba(255,255,255,0.08)" : "transparent";
    avatarSvg = embeddedAvatarDataUrl
      ? `<defs><clipPath id="avClip"><rect x="${layout.avatarX}" y="${layout.avatarY}" width="${layout.avatarSize}" height="${layout.avatarSize}" rx="${layout.avatarRadius}"/></clipPath></defs><rect x="${layout.avatarX}" y="${layout.avatarY}" width="${layout.avatarSize}" height="${layout.avatarSize}" rx="${layout.avatarRadius}" fill="${bgFill}"/><image href="${escapeXml(embeddedAvatarDataUrl)}" x="${layout.avatarX}" y="${layout.avatarY}" width="${layout.avatarSize}" height="${layout.avatarSize}" preserveAspectRatio="${preserveMode}" clip-path="url(#avClip)"/><rect x="${layout.avatarX}" y="${layout.avatarY}" width="${layout.avatarSize}" height="${layout.avatarSize}" rx="${layout.avatarRadius}" fill="none" stroke="${escapeXml(accent)}" stroke-width="4"/>`
      : `<rect x="${layout.avatarX}" y="${layout.avatarY}" width="${layout.avatarSize}" height="${layout.avatarSize}" rx="${layout.avatarRadius}" fill="rgba(255,255,255,0.1)" stroke="${escapeXml(accent)}" stroke-width="4"/><text x="${layout.avatarX + layout.avatarSize / 2}" y="${layout.avatarY + layout.avatarSize / 2 + 12}" text-anchor="middle" font-family="${safeFont}" font-size="${Math.round(layout.avatarSize * 0.35)}" font-weight="900" fill="${escapeXml(palette.textColor)}">${initialLetter}</text>`;
  }

  const subtitleSvg = safeSubtitle
    ? `<text x="${layout.textX}" y="${layout.subtitleY}" text-anchor="${layout.textAnchor}" font-family="${safeFont}" font-size="${layout.subtitleFontSize}" font-weight="600" fill="${escapeXml(palette.mutedColor)}">${safeSubtitle}</text>`
    : "";

  const domainSvg = design.showCardDomain
    ? `<text x="${trimX + layout.pad}" y="${layout.footerY}" font-family="monospace" font-size="22" font-weight="600" fill="${escapeXml(palette.mutedColor)}">${safeDomain}</text>`
    : "";

  return `${chipDefs}${brandSvg}${chipSvg}${nfcIconSvg}${avatarSvg}<text x="${layout.textX}" y="${layout.titleY}" text-anchor="${layout.textAnchor}" font-family="${safeFont}" font-size="${layout.titleFontSize}" font-weight="900" fill="${escapeXml(palette.textColor)}">${safeTitle}</text>${subtitleSvg}${domainSvg}`;
}
