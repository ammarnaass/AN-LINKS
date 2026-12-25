import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  type NfcCardConfigDTO,
  type NfcCardMaterial,
} from "../types/nfc.types";
import type { NfcSurfaceFill } from "../types/nfc-design-config.types";
import { resolveNfcDesignConfig } from "./nfc-design-config.schema";
import {
  PHOTO_SHAPE_CLASSES,
  PRESET_SVG_PALETTES,
  SVG_SHAPE_RADII,
  type FacePaletteTokens,
  type ResolvedCardSurfaceTokens,
} from "./nfc-surface-palettes";

export type { FacePaletteTokens, ResolvedCardSurfaceTokens };
export { PRESET_SVG_PALETTES };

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
    return {
      cssBackground: `linear-gradient(${fill.angle}deg, ${fill.color1} 0%, ${fill.color2} 100%)`,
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
export function resolveCardSurfaceTokens(card: NfcCardConfigDTO): ResolvedCardSurfaceTokens {
  const design = resolveNfcDesignConfig(card.designConfig, card);
  const shapeOption = NFC_CARD_SHAPES.find((s) => s.key === card.cardShape) || NFC_CARD_SHAPES[0];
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
