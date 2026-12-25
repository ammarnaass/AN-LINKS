import type { NfcCardMaterial, NfcCardPattern } from "../types/nfc.types";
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
} from "../types/nfc-design-config.types";

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const PHOTO_SOURCES = new Set<NfcPhotoSource>(["profile", "custom"]);
export const PHOTO_SIZES = new Set<NfcPhotoSize>(["sm", "md", "lg"]);
export const PHOTO_SHAPES = new Set<NfcPhotoShape>(["circle", "rounded", "square"]);
export const PHOTO_FITS = new Set<NfcPhotoFit>(["cover", "contain"]);
export const PHOTO_POSITIONS = new Set<NfcPhotoPosition>(["auto", "start", "center", "end", "top"]);
export const FILL_MODES = new Set<NfcSurfaceFillMode>(["preset", "solid", "gradient"]);
export const FONT_PRESETS = new Set<NfcFontPreset>(["cairo", "tajawal", "ibm_plex", "inter", "mono"]);
export const TITLE_SIZES = new Set<NfcTitleSize>(["sm", "md", "lg"]);
export const TEXT_ALIGNS = new Set<NfcTextAlign>(["auto", "start", "center", "end"]);
export const QR_SIZES = new Set<NfcQrSize>(["sm", "md", "lg"]);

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

export function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function pickEnum<T extends string>(raw: unknown, allowed: Set<T>, fallback: T): T {
  return typeof raw === "string" && allowed.has(raw as T) ? (raw as T) : fallback;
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
