import { sanitizeCustomBackground } from "@/features/appearance/utils/sanitizer";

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

export function validateProfileEnums(body: Record<string, unknown>): string | null {
  if (body.displayName !== undefined && (typeof body.displayName !== "string" || body.displayName.trim().length > 80)) {
    return "اسم العرض يجب ألا يتجاوز 80 حرفاً";
  }
  if (body.bio !== undefined && typeof body.bio !== "string") {
    return "قيمة النبذة غير صالحة";
  }
  if (typeof body.bio === "string" && body.bio.trim().length > 500) {
    return "النبذة يجب ألا تتجاوز 500 حرف";
  }
  if (body.phone !== undefined && body.phone !== null && (typeof body.phone !== "string" || body.phone.trim().length > 30)) {
    return "صيغة رقم الهاتف غير صالحة";
  }
  if (body.location !== undefined && body.location !== null && (typeof body.location !== "string" || body.location.trim().length > 80)) {
    return "قيمة الموقع يجب ألا تتجاوز 80 حرفاً";
  }
  for (const field of PIXEL_ID_FIELDS) {
    const val = body[field];
    if (val !== undefined && val !== null && val !== "") {
      if (typeof val !== "string" || !VALID_PIXEL_ID_REGEX.test(val.trim())) {
        return `معرّف التتبع (${field}) غير صالح`;
      }
    }
  }
  const enumChecks: Array<[string, Set<string>, string]> = [
    ["buttonStyle", VALID_BUTTON_STYLES, "قيمة نمط الزر غير صالحة"],
    ["buttonShadow", VALID_BUTTON_SHADOWS, "قيمة ظل الزر غير صالحة"],
    ["borderRadius", VALID_BORDER_RADII, "قيمة استدارة الحواف غير صالحة"],
    ["font", VALID_FONTS, "قيمة الخط غير صالحة"],
    ["backgroundType", VALID_BACKGROUND_TYPES, "قيمة نوع الخلفية غير صالحة"],
    ["socialPosition", VALID_SOCIAL_POSITIONS, "قيمة موضع روابط التواصل غير صالحة"],
    ["cardStyle", VALID_CARD_STYLES, "قيمة نمط البطاقة غير صالحة"],
    ["layoutMode", VALID_LAYOUT_MODES, "قيمة وضع تخطيط الروابط غير صالحة"],
    ["avatarFrameShape", VALID_AVATAR_FRAME_SHAPES, "قيمة شكل إطار الصورة غير صالحة"],
    ["avatarBorderWidth", VALID_AVATAR_BORDER_WIDTHS, "قيمة سمك إطار الصورة غير صالحة"],
    ["badgeShape", VALID_BADGE_SHAPES, "قيمة شكل الشارة غير صالحة"],
    ["badgeSize", VALID_BADGE_SIZES, "قيمة حجم الشارة غير صالحة"],
  ];
  for (const [key, allowed, err] of enumChecks) {
    if (body[key] !== undefined && (typeof body[key] !== "string" || !allowed.has(body[key] as string))) {
      return err;
    }
  }
  if (body.bgOverlayOpacity !== undefined && (typeof body.bgOverlayOpacity !== "number" || body.bgOverlayOpacity < 0 || body.bgOverlayOpacity > 100)) {
    return "قيمة نسبة التعتيم يجب أن تكون بين 0 و 100";
  }
  return null;
}

export function validateAndExtractCustomBackground(bg: unknown): { value: string | null; error?: string } {
  if (bg === null || bg === "") return { value: null };
  if (typeof bg !== "string") return { value: null, error: "قيمة الخلفية المخصصة يجب أن تكون نصية" };
  const sanitized = sanitizeCustomBackground(bg);
  if (!sanitized) return { value: null, error: "قيمة الخلفية المخصصة غير صالحة أو غير آمنة" };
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
