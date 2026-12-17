import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  type NfcCardConfigDTO,
  type NfcCardMaterial,
  type NfcCardShape,
} from "../types/nfc.types";
import type {
  NfcDesignConfig,
  NfcPhotoShape,
  NfcSurfaceFill,
} from "../types/nfc-design-config.types";
import { resolveNfcDesignConfig } from "./nfc-design-config.schema";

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

const SVG_SHAPE_RADII: Record<NfcCardShape, number> = {
  rounded: 28,
  pill: 46,
  sharp: 8,
};

const PHOTO_SHAPE_CLASSES: Record<NfcPhotoShape, string> = {
  circle: "rounded-full",
  rounded: "rounded-2xl",
  square: "rounded-md",
};

function resolveFaceTokens(
  fill: NfcSurfaceFill,
  textOverride: string | null,
  card: NfcCardConfigDTO
): FacePaletteTokens {
  const base =
    card.material === "custom"
      ? {
          gradStart: card.customBgColor || "#111827",
          gradMid: card.customBgColor || "#111827",
          gradEnd: card.customBgColor || "#111827",
          text: card.customTextColor || "#ffffff",
          muted: card.customTextColor || "#e2e8f0",
          border: "rgba(255,255,255,0.2)",
        }
      : PRESET_SVG_PALETTES[card.material] || PRESET_SVG_PALETTES.matte_black;

  const textColor = textOverride || base.text;
  const mutedColor = textOverride ? `${textOverride}cc` : base.muted;

  if (fill.mode === "solid") {
    return {
      cssBackground: fill.color1,
      gradStart: fill.color1,
      gradMid: fill.color1,
      gradEnd: fill.color1,
      angle: 135,
      textColor,
      mutedColor,
      borderColor: base.border,
      isOverridden: true,
    };
  }

  if (fill.mode === "gradient") {
    const cssBackground = `linear-gradient(${fill.angle}deg, ${fill.color1} 0%, ${fill.color2} 100%)`;
    return {
      cssBackground,
      gradStart: fill.color1,
      gradMid: fill.color1,
      gradEnd: fill.color2,
      angle: fill.angle,
      textColor,
      mutedColor,
      borderColor: base.border,
      isOverridden: true,
    };
  }

  return {
    cssBackground: `linear-gradient(135deg, ${base.gradStart} 0%, ${base.gradMid} 50%, ${base.gradEnd} 100%)`,
    gradStart: base.gradStart,
    gradMid: base.gradMid,
    gradEnd: base.gradEnd,
    angle: 135,
    textColor,
    mutedColor,
    borderColor: base.border,
    isOverridden: Boolean(textOverride),
  };
}

/** Single unified surface & media token resolver used across 2D, 3D, Print Sheet, and SVG exports. */
export function resolveCardSurfaceTokens(
  card: NfcCardConfigDTO
): ResolvedCardSurfaceTokens {
  const design = resolveNfcDesignConfig(card.designConfig, card);
  const shapeOption =
    NFC_CARD_SHAPES.find((s) => s.key === card.cardShape) || NFC_CARD_SHAPES[0];
  const resolvedPhotoUrl =
    design.photoSource === "custom" && design.customPhotoUrl
      ? design.customPhotoUrl
      : card.avatarUrl;

  return {
    design,
    front: resolveFaceTokens(design.frontBg, design.frontTextColor, card),
    back: resolveFaceTokens(design.backBg, design.backTextColor, card),
    shapeRadiusClass: shapeOption.radiusClass,
    svgTrimRadiusPx: SVG_SHAPE_RADII[card.cardShape] ?? 28,
    photoRadiusClass: PHOTO_SHAPE_CLASSES[design.photoShape] ?? "rounded-2xl",
    patternOpacity: Math.max(0, Math.min(1, design.patternOpacity / 100)),
    showChip: design.showChip !== null ? design.showChip : card.cardPattern === "chip",
    resolvedPhotoUrl,
  };
}

export function getLegacyMaterialPreset(material: NfcCardMaterial) {
  return NFC_CARD_MATERIALS.find((m) => m.key === material) || NFC_CARD_MATERIALS[0];
}
