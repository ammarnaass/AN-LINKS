import { parseHexRgb, relativeLuminance } from "../i18n/utils/accent-contrast";
import type { AppearanceConfig } from "../types/appearance-config.types";

export interface ContrastIssue {
  slot: "textPrimary" | "textSecondary" | "buttonText";
  ratio: number;
  required: number;
  suggestedHex: string;
}

export function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.slice(0, 6);
  const r = Number.parseInt(full.slice(0, 2), 16) || 0;
  const g = Number.parseInt(full.slice(2, 4), 16) || 0;
  const b = Number.parseInt(full.slice(4, 6), 16) || 0;
  const a = Math.max(0, Math.min(1, opacityPercent / 100));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

function blendRgbOnBase(fg: [number, number, number], alpha01: number, base: [number, number, number]): [number, number, number] {
  const a = Math.max(0, Math.min(1, alpha01));
  return [
    Math.round(fg[0] * a + base[0] * (1 - a)),
    Math.round(fg[1] * a + base[1] * (1 - a)),
    Math.round(fg[2] * a + base[2] * (1 - a)),
  ];
}

export function getContrastRatio(hexA: string, hexB: string): number | null {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return null;
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function pickAccessibleTextColor(bgRgb: [number, number, number]): "#ffffff" | "#0f172a" {
  const bgLum = relativeLuminance(bgRgb);
  const whiteRatio = (1.0 + 0.05) / (bgLum + 0.05);
  const darkRatio = (bgLum + 0.05) / (relativeLuminance([15, 23, 42]) + 0.05);
  return whiteRatio >= darkRatio ? "#ffffff" : "#0f172a";
}

function rgbContrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const la = relativeLuminance(fg);
  const lb = relativeLuminance(bg);
  return Math.round(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)) * 100) / 100;
}

export function evaluateAppearanceContrast(
  config: AppearanceConfig,
  options?: { isLightTheme?: boolean; accentColor?: string | null }
): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  const baseBackdrop: [number, number, number] = options?.isLightTheme ? [248, 250, 252] : [15, 23, 42];
  const frameRgb = parseHexRgb(config.frameBgColor);
  const effectiveFrameBg = frameRgb
    ? blendRgbOnBase(frameRgb, config.frameBgOpacity / 100, baseBackdrop)
    : baseBackdrop;

  if (config.textPrimaryColor) {
    const fg = parseHexRgb(config.textPrimaryColor);
    const req = config.displayNameSize >= 24 ? 3.0 : 4.5;
    if (fg) {
      const ratio = rgbContrastRatio(fg, effectiveFrameBg);
      if (ratio < req) {
        issues.push({
          slot: "textPrimary",
          ratio,
          required: req,
          suggestedHex: pickAccessibleTextColor(effectiveFrameBg),
        });
      }
    }
  }

  if (config.textSecondaryColor) {
    const fg = parseHexRgb(config.textSecondaryColor);
    if (fg) {
      const ratio = rgbContrastRatio(fg, effectiveFrameBg);
      if (ratio < 4.5) {
        issues.push({
          slot: "textSecondary",
          ratio,
          required: 4.5,
          suggestedHex: pickAccessibleTextColor(effectiveFrameBg),
        });
      }
    }
  }

  if (config.buttonTextColor && (config.buttonBgColor || options?.accentColor)) {
    const btnBg = parseHexRgb(config.buttonBgColor || options?.accentColor);
    const btnFg = parseHexRgb(config.buttonTextColor);
    if (btnBg && btnFg) {
      const ratio = rgbContrastRatio(btnFg, btnBg);
      if (ratio < 4.5) {
        issues.push({
          slot: "buttonText",
          ratio,
          required: 4.5,
          suggestedHex: pickAccessibleTextColor(btnBg),
        });
      }
    }
  }

  return issues;
}
