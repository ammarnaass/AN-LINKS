import { sanitizeCustomBackground } from "@/features/appearance/utils/sanitizer";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getProfileValidationCopy } from "./profile-validation-i18n";

const PIXEL_ID_FIELDS = [
  "metaPixelId",
  "tiktokPixelId",
  "googleAnalyticsId",
  "snapchatPixelId",
] as const;
const VALID_PIXEL_ID_REGEX = /^[A-Za-z0-9_.-]{3,40}$/;

const VALID_BUTTON_STYLES = new Set(["filled", "glass", "soft", "outline"]);
const VALID_BUTTON_SHADOWS = new Set(["none", "soft", "strong", "glow"]);
const VALID_BORDER_RADII = new Set(["rounded-none", "rounded-md", "rounded-xl", "rounded-full"]);
const VALID_FONTS = new Set(["Cairo", "Tajawal", "IBMPlex", "Almarai", "ReadexPro"]);
const VALID_BACKGROUND_TYPES = new Set(["THEME", "SOLID", "GRADIENT", "IMAGE"]);
const VALID_SOCIAL_POSITIONS = new Set(["top", "bottom"]);
const VALID_CARD_STYLES = new Set(["glass", "solid", "glow", "outline"]);
const VALID_LAYOUT_MODES = new Set(["LIST", "BENTO_2D"]);
const VALID_AVATAR_FRAME_SHAPES = new Set(["circle", "squircle", "hexagon", "octagon", "none"]);
const VALID_AVATAR_BORDER_WIDTHS = new Set(["0", "2", "4", "6", "8"]);
const VALID_BADGE_SHAPES = new Set(["circle", "shield", "star", "scallop", "hexagon"]);
const VALID_BADGE_SIZES = new Set(["sm", "md", "lg", "xl"]);

export function validateProfileEnums(
  body: Record<string, unknown>,
  locale: Locale = "ar"
): string | null {
  const t = getProfileValidationCopy(locale);
  if (body.displayName !== undefined && (typeof body.displayName !== "string" || body.displayName.trim().length > 80)) {
    return t.displayNameMax;
  }
  if (body.bio !== undefined && typeof body.bio !== "string") {
    return t.bioInvalid;
  }
  if (typeof body.bio === "string" && body.bio.trim().length > 500) {
    return t.bioMax;
  }
  if (body.phone !== undefined && body.phone !== null && (typeof body.phone !== "string" || body.phone.trim().length > 30)) {
    return t.phoneInvalid;
  }
  if (body.location !== undefined && body.location !== null && (typeof body.location !== "string" || body.location.trim().length > 80)) {
    return t.locationMax;
  }
  for (const field of PIXEL_ID_FIELDS) {
    const val = body[field];
    if (val !== undefined && val !== null && val !== "") {
      if (typeof val !== "string" || !VALID_PIXEL_ID_REGEX.test(val.trim())) {
        return t.pixelInvalid(field);
      }
    }
  }
  const enumChecks: Array<[keyof typeof t.enums, Set<string>]> = [
    ["buttonStyle", VALID_BUTTON_STYLES],
    ["buttonShadow", VALID_BUTTON_SHADOWS],
    ["borderRadius", VALID_BORDER_RADII],
    ["font", VALID_FONTS],
    ["backgroundType", VALID_BACKGROUND_TYPES],
    ["socialPosition", VALID_SOCIAL_POSITIONS],
    ["cardStyle", VALID_CARD_STYLES],
    ["layoutMode", VALID_LAYOUT_MODES],
    ["avatarFrameShape", VALID_AVATAR_FRAME_SHAPES],
    ["avatarBorderWidth", VALID_AVATAR_BORDER_WIDTHS],
    ["badgeShape", VALID_BADGE_SHAPES],
    ["badgeSize", VALID_BADGE_SIZES],
  ];
  for (const [key, allowed] of enumChecks) {
    if (body[key] !== undefined && (typeof body[key] !== "string" || !allowed.has(body[key] as string))) {
      return t.enums[key];
    }
  }
  if (body.bgOverlayOpacity !== undefined && (typeof body.bgOverlayOpacity !== "number" || body.bgOverlayOpacity < 0 || body.bgOverlayOpacity > 100)) {
    return t.opacityRange;
  }
  return null;
}

export function validateAndExtractCustomBackground(
  bg: unknown,
  locale: Locale = "ar"
): { value: string | null; error?: string } {
  const t = getProfileValidationCopy(locale);
  if (bg === null || bg === "") return { value: null };
  if (typeof bg !== "string") return { value: null, error: t.bgNotString };
  const sanitized = sanitizeCustomBackground(bg);
  if (!sanitized) return { value: null, error: t.bgUnsafe };
  return { value: sanitized };
}

export function parseProfileUpdates(body: Record<string, unknown>, data: Record<string, unknown>): void {
  const textFields = ["displayName", "bio", "themeKey"] as const;
  for (const f of textFields) {
    if (typeof body[f] === "string") data[f] = (body[f] as string).trim();
  }
  const nullableFields = [
    "phone",
    "location",
    "metaPixelId",
    "tiktokPixelId",
    "googleAnalyticsId",
    "snapchatPixelId",
  ] as const;
  for (const f of nullableFields) {
    if (typeof body[f] === "string") data[f] = (body[f] as string).trim() || null;
    else if (body[f] === null) data[f] = null;
  }
  const enumFields = [
    "buttonStyle",
    "buttonShadow",
    "borderRadius",
    "font",
    "backgroundType",
    "socialPosition",
    "cardStyle",
    "layoutMode",
    "avatarFrameShape",
    "avatarBorderWidth",
    "badgeShape",
    "badgeSize",
  ] as const;
  for (const f of enumFields) {
    if (typeof body[f] === "string") data[f] = body[f];
  }
  if (typeof body.badgeEnabled === "boolean") data.badgeEnabled = body.badgeEnabled;
  if (typeof body.bgOverlayOpacity === "number") {
    data.bgOverlayOpacity = Math.max(0, Math.min(100, Math.round(body.bgOverlayOpacity)));
  }
  if (typeof body.accentColor === "string") data.accentColor = body.accentColor.trim();
  if (typeof body.seoIndexing === "boolean") data.seoIndexing = body.seoIndexing;
  if (typeof body.isPublished === "boolean") data.isPublished = body.isPublished;
}

export function buildDefaultProfileData(userId: string, displayName: string, overrides: Record<string, unknown> = {}) {
  return {
    userId,
    displayName: (overrides.displayName as string) || displayName || "مستخدم جديد",
    bio: (overrides.bio as string) || "",
    avatarUrl: (overrides.avatarUrl as string) || null,
    phone: (overrides.phone as string) || null,
    location: (overrides.location as string) || null,
    seoIndexing: typeof overrides.seoIndexing === "boolean" ? overrides.seoIndexing : true,
    themeKey: (overrides.themeKey as string) || "layanDark",
    accentColor: (overrides.accentColor as string) || "#4edea3",
    buttonStyle: (overrides.buttonStyle as string) || "filled",
    buttonShadow: (overrides.buttonShadow as string) || "none",
    borderRadius: (overrides.borderRadius as string) || "rounded-xl",
    font: (overrides.font as string) || "Cairo",
    backgroundType: (overrides.backgroundType as string) || "THEME",
    customBackground: (overrides.customBackground as string) || null,
    socialPosition: (overrides.socialPosition as string) || "top",
    cardStyle: (overrides.cardStyle as string) || "glass",
    layoutMode: (overrides.layoutMode as string) || "LIST",
    bgOverlayOpacity: typeof overrides.bgOverlayOpacity === "number" ? overrides.bgOverlayOpacity : 40,
    isPublished: typeof overrides.isPublished === "boolean" ? overrides.isPublished : true,
    metaPixelId: (overrides.metaPixelId as string) || null,
    tiktokPixelId: (overrides.tiktokPixelId as string) || null,
    googleAnalyticsId: (overrides.googleAnalyticsId as string) || null,
    snapchatPixelId: (overrides.snapchatPixelId as string) || null,
    avatarFrameShape: (overrides.avatarFrameShape as string) || "circle",
    avatarBorderWidth: (overrides.avatarBorderWidth as string) || "2",
    avatarBorderColor: (overrides.avatarBorderColor as string) || null,
    badgeEnabled: typeof overrides.badgeEnabled === "boolean" ? overrides.badgeEnabled : true,
    badgeShape: (overrides.badgeShape as string) || "circle",
    badgeSize: (overrides.badgeSize as string) || "md",
    badgeColor: (overrides.badgeColor as string) || null,
    badgeIcon: (overrides.badgeIcon as string) || "CheckCircle2",
  };
}
