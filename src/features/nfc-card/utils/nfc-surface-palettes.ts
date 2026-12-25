import type { NfcCardMaterial, NfcCardShape } from "../types/nfc.types";
import type { NfcDesignConfig, NfcPhotoShape } from "../types/nfc-design-config.types";

export interface FacePaletteTokens {
  cssBackground: string;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  angle: number;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  isOverridden: boolean;
}

export interface ResolvedCardSurfaceTokens {
  design: NfcDesignConfig;
  front: FacePaletteTokens;
  back: FacePaletteTokens;
  shapeRadiusClass: string;
  svgTrimRadiusPx: number;
  photoRadiusClass: string;
  patternOpacity: number;
  showChip: boolean;
  resolvedPhotoUrl: string | null;
}

export const PRESET_SVG_PALETTES: Record<
  NfcCardMaterial,
  { gradStart: string; gradMid: string; gradEnd: string; text: string; muted: string; border: string }
> = {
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

export const SVG_SHAPE_RADII: Record<NfcCardShape, number> = {
  rounded: 28,
  pill: 46,
  sharp: 8,
};

export const PHOTO_SHAPE_CLASSES: Record<NfcPhotoShape, string> = {
  circle: "rounded-full",
  rounded: "rounded-2xl",
  square: "rounded-md",
};
