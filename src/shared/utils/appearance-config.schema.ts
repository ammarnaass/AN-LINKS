import { sanitizeThumbnailUrl } from "./url-sanitizer";
import {
  ALL_BIO_SECTIONS,
  type AppearanceConfig,
  type BioBgPattern,
  type BioBgSize,
  type BioButtonHeight,
  type BioButtonHover,
  type BioContentDensity,
  type BioFrameBlur,
  type BioFramePadding,
  type BioFrameRadius,
  type BioFrameShadow,
  type BioHeaderAlign,
  type BioLineHeight,
  type BioSectionKey,
  type BioTextAlign,
  type PartialAppearanceConfig,
} from "../types/appearance-config.types";

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const BG_PATTERNS = new Set<BioBgPattern>(["none", "dots", "grid", "noise", "aurora"]);
const BG_SIZES = new Set<BioBgSize>(["cover", "contain"]);
const FRAME_PADDINGS = new Set<BioFramePadding>(["compact", "normal", "airy"]);
const FRAME_RADII = new Set<BioFrameRadius>(["none", "md", "xl", "2xl", "3xl"]);
const FRAME_BLURS = new Set<BioFrameBlur>(["none", "sm", "md", "lg", "xl"]);
const FRAME_SHADOWS = new Set<BioFrameShadow>(["none", "soft", "strong", "glow"]);
const BUTTON_HEIGHTS = new Set<BioButtonHeight>(["compact", "normal", "tall"]);
const BUTTON_HOVERS = new Set<BioButtonHover>(["none", "lift", "glow", "scale", "pulse"]);
const TEXT_ALIGNS = new Set<BioTextAlign>(["center", "start"]);
const LINE_HEIGHTS = new Set<BioLineHeight>(["tight", "normal", "relaxed"]);
const DENSITIES = new Set<BioContentDensity>(["compact", "normal", "airy"]);
const AVATAR_SHADOWS = new Set<"none" | "soft" | "strong">(["none", "soft", "strong"]);
const HEADER_ALIGNS = new Set<BioHeaderAlign>(["center", "start"]);

export const DEFAULT_APPEARANCE_CONFIG: AppearanceConfig = {
  coverBannerUrl: null,
  coverBannerHeight: 132,
  coverBannerOpacity: 100,
  avatarSize: 96,
  avatarGlow: false,
  avatarShadow: "soft",
  headerAlign: "center",
  showBio: true,
  showLocation: true,
  showShareQr: true,
  showLinksCount: true,

  bgBlur: 0,
  bgBrightness: 100,
  bgSize: "cover",
  bgPattern: "none",
  overlayColor: "#000000",
  ambientGlowEnabled: true,
  ambientGlowColor: null,

  frameMaxWidth: 460,
  framePadding: "normal",
  frameRadius: "2xl",
  frameBorderWidth: 1,
  frameBorderColor: null,
  frameBgColor: null,
  frameBgOpacity: 85,
  frameBackdropBlur: "md",
  frameShadow: "soft",

  buttonBgColor: null,
  buttonTextColor: null,
  buttonBorderColor: null,
  buttonBorderWidth: 0,
  buttonGap: 14,
  buttonHeight: "normal",
  buttonTextAlign: "center",
  buttonHoverEffect: "lift",

  textPrimaryColor: null,
  textSecondaryColor: null,
  displayNameSize: 22,
  bioSize: 14,
  bioLineHeight: "relaxed",
  contentDensity: "normal",

  sectionOrder: [...ALL_BIO_SECTIONS],
  showStore: true,
  showBooking: true,
  showNewsletter: true,
  showFooterReport: true,
};

function clampInt(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== "number" || !Number.isFinite(val)) return undefined;
  const rounded = Math.round(val);
  if (rounded < min || rounded > max) return undefined;
  return rounded;
}

function asEnum<T extends string>(val: unknown, allowed: Set<T>): T | undefined {
  return typeof val === "string" && allowed.has(val as T) ? (val as T) : undefined;
}

function asOptionalHex(val: unknown): { ok: true; value: string | null | undefined } | { ok: false } {
  if (val === undefined) return { ok: true, value: undefined };
  if (val === null || val === "") return { ok: true, value: null };
  if (typeof val === "string" && HEX_COLOR_RE.test(val.trim())) {
    return { ok: true, value: val.trim() };
  }
  return { ok: false };
}

function normalizeSectionOrder(input?: unknown): BioSectionKey[] {
  const seen = new Set<BioSectionKey>();
  const ordered: BioSectionKey[] = [];
  if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item === "string" && ALL_BIO_SECTIONS.includes(item as BioSectionKey)) {
        const key = item as BioSectionKey;
        if (!seen.has(key)) {
          seen.add(key);
          ordered.push(key);
        }
      }
    }
  }
  for (const key of ALL_BIO_SECTIONS) {
    if (!seen.has(key)) ordered.push(key);
  }
  return ordered;
}

export function validateAppearanceConfigPatch(
  raw: unknown
): { valid: true; value: PartialAppearanceConfig | null } | { valid: false; error: string } {
  if (raw === null) return { valid: true, value: null };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, error: "Invalid appearanceConfig object" };
  }

  const src = raw as Record<string, unknown>;
  const out: PartialAppearanceConfig = {};

  if (src.coverBannerUrl !== undefined) {
    if (src.coverBannerUrl === null || src.coverBannerUrl === "") {
      out.coverBannerUrl = null;
    } else if (typeof src.coverBannerUrl === "string") {
      const check = sanitizeThumbnailUrl(src.coverBannerUrl.trim());
      if (!check.valid || !check.normalizedUrl) {
        return { valid: false, error: check.error || "Invalid cover banner URL" };
      }
      out.coverBannerUrl = check.normalizedUrl;
    } else {
      return { valid: false, error: "Invalid coverBannerUrl" };
    }
  }

  const intFields: Array<[keyof AppearanceConfig, number, number]> = [
    ["coverBannerHeight", 80, 240], ["coverBannerOpacity", 10, 100], ["avatarSize", 64, 140],
    ["bgBlur", 0, 24], ["bgBrightness", 50, 130], ["frameMaxWidth", 380, 720],
    ["frameBorderWidth", 0, 4], ["frameBgOpacity", 0, 100], ["buttonBorderWidth", 0, 4],
    ["buttonGap", 6, 28], ["displayNameSize", 16, 36], ["bioSize", 12, 20],
  ];
  for (const [k, min, max] of intFields) {
    if (src[k] !== undefined) {
      const n = clampInt(src[k], min, max);
      if (n === undefined) return { valid: false, error: `${k} must be between ${min} and ${max}` };
      (out as Record<string, unknown>)[k] = n;
    }
  }

  const boolKeys: Array<keyof AppearanceConfig> = [
    "avatarGlow", "showBio", "showLocation", "showShareQr", "showLinksCount",
    "ambientGlowEnabled", "showStore", "showBooking", "showNewsletter", "showFooterReport",
  ];
  for (const k of boolKeys) {
    if (typeof src[k] === "boolean") (out as Record<string, unknown>)[k] = src[k];
  }

  const hexKeys: Array<keyof AppearanceConfig> = [
    "overlayColor", "ambientGlowColor", "frameBorderColor", "frameBgColor",
    "buttonBgColor", "buttonTextColor", "buttonBorderColor", "textPrimaryColor", "textSecondaryColor",
  ];
  for (const k of hexKeys) {
    const check = asOptionalHex(src[k]);
    if (!check.ok) return { valid: false, error: `Invalid hex color for ${k}` };
    if (check.value !== undefined) {
      if (k === "overlayColor" && check.value === null) return { valid: false, error: "overlayColor cannot be null" };
      (out as Record<string, unknown>)[k] = check.value;
    }
  }

  const assignEnum = <T extends string>(k: keyof AppearanceConfig, set: Set<T>) => {
    const v = asEnum(src[k], set);
    if (v) (out as Record<string, unknown>)[k] = v;
  };
  assignEnum("avatarShadow", AVATAR_SHADOWS);
  assignEnum("headerAlign", HEADER_ALIGNS);
  assignEnum("bgSize", BG_SIZES);
  assignEnum("bgPattern", BG_PATTERNS);
  assignEnum("framePadding", FRAME_PADDINGS);
  assignEnum("frameRadius", FRAME_RADII);
  assignEnum("frameBackdropBlur", FRAME_BLURS);
  assignEnum("frameShadow", FRAME_SHADOWS);
  assignEnum("buttonHeight", BUTTON_HEIGHTS);
  assignEnum("buttonTextAlign", TEXT_ALIGNS);
  assignEnum("buttonHoverEffect", BUTTON_HOVERS);
  assignEnum("bioLineHeight", LINE_HEIGHTS);
  assignEnum("contentDensity", DENSITIES);

  if (src.sectionOrder !== undefined) {
    out.sectionOrder = normalizeSectionOrder(src.sectionOrder);
  }

  return { valid: true, value: out };
}

export function resolveAppearanceConfig(raw: unknown): AppearanceConfig {
  const checked = validateAppearanceConfigPatch(raw);
  if (!checked.valid || !checked.value) {
    return { ...DEFAULT_APPEARANCE_CONFIG, sectionOrder: [...ALL_BIO_SECTIONS] };
  }
  return {
    ...DEFAULT_APPEARANCE_CONFIG,
    ...checked.value,
    sectionOrder: checked.value.sectionOrder
      ? normalizeSectionOrder(checked.value.sectionOrder)
      : [...ALL_BIO_SECTIONS],
  };
}

export function mergeAppearanceConfig(
  current: unknown,
  patch: PartialAppearanceConfig
): AppearanceConfig {
  const base = resolveAppearanceConfig(current);
  const checked = validateAppearanceConfigPatch(patch);
  if (!checked.valid || !checked.value) return base;
  return {
    ...base,
    ...checked.value,
    sectionOrder: checked.value.sectionOrder
      ? normalizeSectionOrder(checked.value.sectionOrder)
      : base.sectionOrder,
  };
}
