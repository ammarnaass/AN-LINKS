import type {
  NfcDesignConfig,
  NfcSurfaceFill,
  PartialNfcDesignConfig,
} from "../types/nfc-design-config.types";
import {
  FILL_MODES,
  FONT_PRESETS,
  HEX_COLOR_RE,
  PHOTO_FITS,
  PHOTO_POSITIONS,
  PHOTO_SHAPES,
  PHOTO_SIZES,
  PHOTO_SOURCES,
  QR_SIZES,
  TEXT_ALIGNS,
  TITLE_SIZES,
  type LegacyNfcCardSurfaceFields,
  buildDefaultNfcDesignConfig,
  clampNumber,
  normalizeHex,
  pickEnum,
  sanitizeNfcPhotoUrl,
} from "./nfc-design-config.defaults";

export type { LegacyNfcCardSurfaceFields };
export { buildDefaultNfcDesignConfig, normalizeHex, sanitizeNfcPhotoUrl };

function resolveSurfaceFill(raw: unknown, fallback: NfcSurfaceFill): NfcSurfaceFill {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  return {
    mode: pickEnum(obj.mode, FILL_MODES, fallback.mode),
    color1: normalizeHex(obj.color1, fallback.color1),
    color2: normalizeHex(obj.color2, fallback.color2),
    angle: clampNumber(obj.angle, 0, 360, fallback.angle),
  };
}

/** Hydrates and sanitizes a persisted/partial designConfig with zero legacy drift. */
export function resolveNfcDesignConfig(
  rawConfig: unknown,
  legacy: LegacyNfcCardSurfaceFields = {}
): NfcDesignConfig {
  const defaults = buildDefaultNfcDesignConfig(legacy);
  if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
    return defaults;
  }
  const raw = rawConfig as Record<string, unknown>;

  return {
    v: 1,
    photoSource: pickEnum(raw.photoSource, PHOTO_SOURCES, defaults.photoSource),
    customPhotoUrl:
      raw.customPhotoUrl === null
        ? null
        : sanitizeNfcPhotoUrl(raw.customPhotoUrl) ?? defaults.customPhotoUrl,
    photoSize: pickEnum(raw.photoSize, PHOTO_SIZES, defaults.photoSize),
    photoShape: pickEnum(raw.photoShape, PHOTO_SHAPES, defaults.photoShape),
    photoFit: pickEnum(raw.photoFit, PHOTO_FITS, defaults.photoFit),
    photoPosition: pickEnum(raw.photoPosition, PHOTO_POSITIONS, defaults.photoPosition),
    frontBg: resolveSurfaceFill(raw.frontBg, defaults.frontBg),
    backBg: resolveSurfaceFill(raw.backBg, defaults.backBg),
    frontTextColor:
      raw.frontTextColor === null
        ? null
        : HEX_COLOR_RE.test(String(raw.frontTextColor ?? ""))
          ? String(raw.frontTextColor).trim()
          : defaults.frontTextColor,
    backTextColor:
      raw.backTextColor === null
        ? null
        : HEX_COLOR_RE.test(String(raw.backTextColor ?? ""))
          ? String(raw.backTextColor).trim()
          : defaults.backTextColor,
    patternOpacity: clampNumber(raw.patternOpacity, 0, 100, defaults.patternOpacity),
    showChip:
      typeof raw.showChip === "boolean"
        ? raw.showChip
        : raw.showChip === null
          ? null
          : defaults.showChip,
    fontFamily: pickEnum(raw.fontFamily, FONT_PRESETS, defaults.fontFamily),
    titleSize: pickEnum(raw.titleSize, TITLE_SIZES, defaults.titleSize),
    textAlign: pickEnum(raw.textAlign, TEXT_ALIGNS, defaults.textAlign),
    showBrandLogo:
      typeof raw.showBrandLogo === "boolean" ? raw.showBrandLogo : defaults.showBrandLogo,
    showCardDomain:
      typeof raw.showCardDomain === "boolean" ? raw.showCardDomain : defaults.showCardDomain,
    qrSize: pickEnum(raw.qrSize, QR_SIZES, defaults.qrSize),
    backPrompt:
      typeof raw.backPrompt === "string"
        ? raw.backPrompt.trim().slice(0, 60)
        : defaults.backPrompt,
  };
}

/** Merges partial client patches onto an existing normalized NfcDesignConfig. */
export function mergeNfcDesignConfig(
  current: unknown,
  patch: PartialNfcDesignConfig | undefined,
  legacy: LegacyNfcCardSurfaceFields = {}
): NfcDesignConfig {
  const base = resolveNfcDesignConfig(current, legacy);
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    return base;
  }
  const merged = {
    ...base,
    ...patch,
    frontBg: patch.frontBg ? { ...base.frontBg, ...patch.frontBg } : base.frontBg,
    backBg: patch.backBg ? { ...base.backBg, ...patch.backBg } : base.backBg,
  };
  return resolveNfcDesignConfig(merged, legacy);
}
