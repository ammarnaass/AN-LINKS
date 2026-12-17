import { NfcCardConfigDTO, NfcCardMaterial } from "../types/nfc.types";
import { PRINT_SPECIFICATIONS } from "../types/nfc-print.types";
import { ensurePublicNfcUrl, resolvePublicAppOrigin } from "./nfc-origin.utils";

export interface NfcExportOptions {
  includeBleed?: boolean;
  includeCropMarks?: boolean;
}

export interface MaterialRenderPalette {
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  text: string;
  muted: string;
  border: string;
}

export const MATERIAL_PALETTES: Record<NfcCardMaterial, MaterialRenderPalette> = {
  matte_black: {
    gradStart: "#18181b",
    gradMid: "#0a0a0a",
    gradEnd: "#000000",
    text: "#ffffff",
    muted: "#a1a1aa",
    border: "rgba(255,255,255,0.16)",
  },
  brushed_metal: {
    gradStart: "#334155",
    gradMid: "#1e293b",
    gradEnd: "#020617",
    text: "#f8fafc",
    muted: "#cbd5e1",
    border: "rgba(148,163,184,0.3)",
  },
  emerald_glass: {
    gradStart: "#022c22",
    gradMid: "#042f2e",
    gradEnd: "#020617",
    text: "#ecfdf5",
    muted: "rgba(167,243,208,0.78)",
    border: "rgba(52,211,153,0.3)",
  },
  pearl_minimal: {
    gradStart: "#fafaf9",
    gradMid: "#ffffff",
    gradEnd: "#f1f5f9",
    text: "#0f172a",
    muted: "#475569",
    border: "#cbd5e1",
  },
  royal_gold: {
    gradStart: "#451a03",
    gradMid: "#1c1917",
    gradEnd: "#0a0a0a",
    text: "#fffbeb",
    muted: "rgba(253,230,138,0.82)",
    border: "rgba(251,191,36,0.4)",
  },
  custom: {
    gradStart: "#111827",
    gradMid: "#111827",
    gradEnd: "#111827",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.75)",
    border: "rgba(255,255,255,0.2)",
  },
};

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function getMaterialPalette(card: NfcCardConfigDTO): MaterialRenderPalette {
  if (card.material === "custom") {
    return {
      gradStart: card.customBgColor || "#111827",
      gradMid: card.customBgColor || "#111827",
      gradEnd: card.customBgColor || "#111827",
      text: card.customTextColor || "#ffffff",
      muted: card.customTextColor || "#e2e8f0",
      border: "rgba(255,255,255,0.2)",
    };
  }
  return MATERIAL_PALETTES[card.material] || MATERIAL_PALETTES.matte_black;
}

export function getPrintExportPixelDimensions(
  orientation: "horizontal" | "vertical",
  options: NfcExportOptions = {}
) {
  const isVertical = orientation === "vertical";
  const trimW = isVertical ? PRINT_SPECIFICATIONS.heightPx300Dpi : PRINT_SPECIFICATIONS.widthPx300Dpi;
  const trimH = isVertical ? PRINT_SPECIFICATIONS.widthPx300Dpi : PRINT_SPECIFICATIONS.heightPx300Dpi;
  const targetBleedW = isVertical ? PRINT_SPECIFICATIONS.bleedHeightPx300Dpi : PRINT_SPECIFICATIONS.bleedWidthPx300Dpi;
  const targetBleedH = isVertical ? PRINT_SPECIFICATIONS.bleedWidthPx300Dpi : PRINT_SPECIFICATIONS.bleedHeightPx300Dpi;

  const artW = options.includeBleed ? targetBleedW : trimW;
  const artH = options.includeBleed ? targetBleedH : trimH;
  const bleedX = (artW - trimW) / 2;
  const bleedY = (artH - trimH) / 2;
  const cropMargin = options.includeCropMarks ? 28 : 0;

  return {
    trimW, trimH, bleedX, bleedY, artW, artH, cropMargin,
    totalW: artW + cropMargin * 2,
    totalH: artH + cropMargin * 2,
    trimX: cropMargin + bleedX,
    trimY: cropMargin + bleedY,
  };
}

export function resolveDisplayDomain(card: NfcCardConfigDTO): string {
  try {
    const u = new URL(ensurePublicNfcUrl(card.nfcTapUrl));
    return `${u.host}/${card.username}`;
  } catch {
    const host = new URL(resolvePublicAppOrigin([process.env.NEXT_PUBLIC_APP_URL])).host;
    return `${host}/${card.username}`;
  }
}

export function angleToSvgLinearCoords(angleDeg: number): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const x2 = 0.5 + Math.cos(rad) * 0.5;
  const y2 = 0.5 + Math.sin(rad) * 0.5;
  const x1 = 1 - x2;
  const y1 = 1 - y2;
  return {
    x1: `${Math.round(x1 * 100)}%`,
    y1: `${Math.round(y1 * 100)}%`,
    x2: `${Math.round(x2 * 100)}%`,
    y2: `${Math.round(y2 * 100)}%`,
  };
}

export function buildPatternSvg(
  card: NfcCardConfigDTO,
  accent: string,
  artX: number,
  artY: number,
  artW: number,
  artH: number,
  trimY: number,
  trimH: number,
  opacityScale = 0.22
) {
  const op = Math.max(0, Math.min(1, opacityScale));
  if (op <= 0 || card.cardPattern === "none") return "";

  if (card.cardPattern === "grid") {
    return `<defs><pattern id="gridPat" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M 44 0 L 0 0 0 44" fill="none" stroke="${escapeXml(accent)}" stroke-opacity="${op.toFixed(2)}" stroke-width="1.5"/></pattern></defs><rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="url(#gridPat)" />`;
  }
  if (card.cardPattern === "waves") {
    const waveY1 = Math.round(trimY + trimH * 0.68);
    const waveY2 = Math.round(trimY + trimH * 0.82);
    const op2 = Math.max(0, op * 0.65);
    return `<path d="M ${artX} ${waveY1} Q ${artX + artW * 0.28} ${waveY1 - 95} ${artX + artW * 0.55} ${waveY1 - 10} T ${artX + artW} ${waveY1 - 40} L ${artX + artW} ${artY + artH} L ${artX} ${artY + artH} Z" fill="${escapeXml(accent)}" fill-opacity="${op.toFixed(2)}"/><path d="M ${artX} ${waveY2} Q ${artX + artW * 0.35} ${waveY2 - 65} ${artX + artW * 0.65} ${waveY2 - 12} T ${artX + artW} ${waveY2 - 28} L ${artX + artW} ${artY + artH} L ${artX} ${artY + artH} Z" fill="${escapeXml(accent)}" fill-opacity="${op2.toFixed(2)}"/>`;
  }
  if (card.cardPattern === "glow") {
    return `<defs><radialGradient id="glowGrad" cx="0.15" cy="0.15" r="0.45"><stop offset="0%" stop-color="${escapeXml(accent)}" stop-opacity="${op.toFixed(2)}"/><stop offset="100%" stop-color="${escapeXml(accent)}" stop-opacity="0"/></radialGradient></defs><rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="url(#glowGrad)" />`;
  }
  return "";
}
