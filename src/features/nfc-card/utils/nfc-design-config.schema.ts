import type {
  NfcCardMaterial,
  NfcCardPattern,
} from "../types/nfc.types";
import type {
  NfcDesignConfig,
  NfcFontPreset,
  NfcPhotoFit,
  NfcPhotoPosition,
  NfcPhotoShape,
  NfcPhotoSize,
  NfcPhotoSource,
  NfcQrSize,
  NfcSurfaceFill,
  NfcSurfaceFillMode,
  NfcTextAlign,
  NfcTitleSize,
  PartialNfcDesignConfig,
} from "../types/nfc-design-config.types";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const PHOTO_SOURCES = new Set<NfcPhotoSource>(["profile", "custom"]);
const PHOTO_SIZES = new Set<NfcPhotoSize>(["sm", "md", "lg"]);
const PHOTO_SHAPES = new Set<NfcPhotoShape>(["circle", "rounded", "square"]);
const PHOTO_FITS = new Set<NfcPhotoFit>(["cover", "contain"]);
const PHOTO_POSITIONS = new Set<NfcPhotoPosition>(["auto", "start", "center", "end", "top"]);
const FILL_MODES = new Set<NfcSurfaceFillMode>(["preset", "solid", "gradient"]);
const FONT_PRESETS = new Set<NfcFontPreset>(["cairo", "tajawal", "ibm_plex", "inter", "mono"]);
const TITLE_SIZES = new Set<NfcTitleSize>(["sm", "md", "lg"]);
const TEXT_ALIGNS = new Set<NfcTextAlign>(["auto", "start", "center", "end"]);
const QR_SIZES = new Set<NfcQrSize>(["sm", "md", "lg"]);

export interface LegacyNfcCardSurfaceFields {
  material?: NfcCardMaterial | string;
  customBgColor?: string | null;
  customTextColor?: string | null;
  cardPattern?: NfcCardPattern | string;
}

/** Validates #RRGGBB hex color strings with safe fallback. */
export function normalizeHex(raw: unknown, fallback: string): string {
  if (typeof raw === "string") {
    const clean = raw.trim();
    if (HEX_COLOR_RE.test(clean)) return clean;
  }
  return fallback;
}

/** Validates custom card media URLs (local /uploads/ or safe HTTPS URLs only). */
export function sanitizeNfcPhotoUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().slice(0, 500);
  if (!clean) return null;
  if (clean.startsWith("/uploads/") && !clean.includes("..")) {
    return clean;
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function pickEnum<T extends string>(raw: unknown, allowed: Set<T>, fallback: T): T {
  return typeof raw === "string" && allowed.has(raw as T) ? (raw as T) : fallback;
}

function resolveSurfaceFill(
  raw: unknown,
  fallback: NfcSurfaceFill
): NfcSurfaceFill {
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

/** Returns canonical defaults derived cleanly from legacy scalar card properties. */
export function buildDefaultNfcDesignConfig(
  legacy: LegacyNfcCardSurfaceFields = {}
): NfcDesignConfig {
  const legacyBg = normalizeHex(legacy.customBgColor, "#111827");
  const legacyText = normalizeHex(legacy.customTextColor, "#ffffff");
  const isCustomPreset = legacy.material === "custom";
  const defaultFill: NfcSurfaceFill = {
    mode: isCustomPreset ? "solid" : "preset",
    color1: legacyBg,
    color2: "#064e3b",
    angle: 135,
  };

  return {
    v: 1,
    photoSource: "profile",
    customPhotoUrl: null,
    photoSize: "md",
    photoShape: "rounded",
    photoFit: "cover",
    photoPosition: "auto",
    frontBg: { ...defaultFill },
    backBg: { ...defaultFill },
    frontTextColor: isCustomPreset ? legacyText : null,
    backTextColor: isCustomPreset ? legacyText : null,
    patternOpacity: 22,
    showChip: legacy.cardPattern === "chip" ? true : null,
    fontFamily: "cairo",
    titleSize: "md",
    textAlign: "auto",
    showBrandLogo: true,
    showCardDomain: true,
    qrSize: "md",
    backPrompt: "",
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
