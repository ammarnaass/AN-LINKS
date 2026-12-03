import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { sanitizeCustomBackground } from "@/features/appearance/utils/sanitizer";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { parseSafeStyleField } from "@/features/links/server/link-validation.helper";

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

function validateProfileEnums(body: Record<string, unknown>): string | null {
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
  if (body.buttonStyle !== undefined && (typeof body.buttonStyle !== "string" || !VALID_BUTTON_STYLES.has(body.buttonStyle))) {
    return "قيمة نمط الزر غير صالحة";
  }
  if (body.buttonShadow !== undefined && (typeof body.buttonShadow !== "string" || !VALID_BUTTON_SHADOWS.has(body.buttonShadow))) {
    return "قيمة ظل الزر غير صالحة";
  }
  if (body.borderRadius !== undefined && (typeof body.borderRadius !== "string" || !VALID_BORDER_RADII.has(body.borderRadius))) {
    return "قيمة استدارة الحواف غير صالحة";
  }
  if (body.font !== undefined && (typeof body.font !== "string" || !VALID_FONTS.has(body.font))) {
    return "قيمة الخط غير صالحة";
  }
  if (body.backgroundType !== undefined && (typeof body.backgroundType !== "string" || !VALID_BACKGROUND_TYPES.has(body.backgroundType))) {
    return "قيمة نوع الخلفية غير صالحة";
  }
  if (body.socialPosition !== undefined && (typeof body.socialPosition !== "string" || !VALID_SOCIAL_POSITIONS.has(body.socialPosition))) {
    return "قيمة موضع روابط التواصل غير صالحة";
  }
  if (body.cardStyle !== undefined && (typeof body.cardStyle !== "string" || !VALID_CARD_STYLES.has(body.cardStyle))) {
    return "قيمة نمط البطاقة غير صالحة";
  }
  if (body.layoutMode !== undefined && (typeof body.layoutMode !== "string" || !VALID_LAYOUT_MODES.has(body.layoutMode))) {
    return "قيمة وضع تخطيط الروابط غير صالحة";
  }
  if (body.avatarFrameShape !== undefined && (typeof body.avatarFrameShape !== "string" || !VALID_AVATAR_FRAME_SHAPES.has(body.avatarFrameShape))) {
    return "قيمة شكل إطار الصورة غير صالحة";
  }
  if (body.avatarBorderWidth !== undefined && (typeof body.avatarBorderWidth !== "string" || !VALID_AVATAR_BORDER_WIDTHS.has(body.avatarBorderWidth))) {
    return "قيمة سمك إطار الصورة غير صالحة";
  }
  if (body.badgeShape !== undefined && (typeof body.badgeShape !== "string" || !VALID_BADGE_SHAPES.has(body.badgeShape))) {
    return "قيمة شكل الشارة غير صالحة";
  }
  if (body.badgeSize !== undefined && (typeof body.badgeSize !== "string" || !VALID_BADGE_SIZES.has(body.badgeSize))) {
    return "قيمة حجم الشارة غير صالحة";
  }
  if (body.bgOverlayOpacity !== undefined && (typeof body.bgOverlayOpacity !== "number" || body.bgOverlayOpacity < 0 || body.bgOverlayOpacity > 100)) {
    return "قيمة نسبة التعتيم يجب أن تكون بين 0 و 100";
  }
  return null;
}

function validateAndExtractCustomBackground(bg: unknown): { value: string | null; error?: string } {
  if (bg === null || bg === "") {
    return { value: null };
  }
  if (typeof bg !== "string") {
    return { value: null, error: "قيمة الخلفية المخصصة يجب أن تكون نصية" };
  }
  const sanitized = sanitizeCustomBackground(bg);
  if (!sanitized) {
    return { value: null, error: "قيمة الخلفية المخصصة غير صالحة أو غير آمنة" };
  }
  return { value: sanitized };
}

function parseProfileUpdates(body: Record<string, unknown>, data: Record<string, unknown>): void {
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
  // Handled cleanly via validated style pipeline above
  if (typeof body.badgeEnabled === "boolean") data.badgeEnabled = body.badgeEnabled;
  if (typeof body.bgOverlayOpacity === "number") {
    data.bgOverlayOpacity = Math.max(0, Math.min(100, Math.round(body.bgOverlayOpacity)));
  }
  if (typeof body.accentColor === "string") data.accentColor = body.accentColor.trim();
  if (typeof body.seoIndexing === "boolean") data.seoIndexing = body.seoIndexing;
  if (typeof body.isPublished === "boolean") data.isPublished = body.isPublished;
}

function buildDefaultProfileData(userId: string, displayName: string, overrides: Record<string, unknown> = {}) {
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

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح، يرجى تسجيل الدخول" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: "المستخدم غير موجود" }, { status: 404 });
    }

    const profile =
      user.profile ||
      (await prisma.profile.upsert({
        where: { userId: session.user.id },
        update: {},
        create: buildDefaultProfileData(user.id, user.username),
      }));

    return NextResponse.json({
      success: true,
      profile: {
        ...profile,
        email: user.email,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب الملف الشخصي" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح، يرجى تسجيل الدخول" }, { status: 401 });
    }

    const body = await request.json();
    const enumError = validateProfileEnums(body);
    if (enumError) {
      return NextResponse.json({ success: false, error: enumError }, { status: 400 });
    }

    if (body.accentColor !== undefined && (typeof body.accentColor !== "string" || !/^#([0-9a-fA-F]{3,8})$/.test(body.accentColor.trim()))) {
      return NextResponse.json({ success: false, error: "قيمة لون التمييز غير صالحة" }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        data.avatarUrl = null;
      } else {
        const avatarCheck = sanitizeThumbnailUrl(body.avatarUrl);
        if (!avatarCheck.valid || !avatarCheck.normalizedUrl) {
          return NextResponse.json({ success: false, error: avatarCheck.error || "رابط الصورة الشخصية غير صالح" }, { status: 400 });
        }
        data.avatarUrl = avatarCheck.normalizedUrl;
      }
    }

    for (const styleField of ["avatarBorderColor", "badgeColor", "badgeIcon"] as const) {
      if (body[styleField] !== undefined) {
        const check = parseSafeStyleField(body[styleField], styleField);
        if (!check.valid) {
          return NextResponse.json({ success: false, error: check.error || "قيمة نمط غير صالحة" }, { status: 400 });
        }
        data[styleField] = check.value ?? null;
      }
    }

    if (body.customBackground !== undefined) {
      const bgResult = validateAndExtractCustomBackground(body.customBackground);
      if (bgResult.error) {
        return NextResponse.json({ success: false, error: bgResult.error }, { status: 400 });
      }
      data.customBackground = bgResult.value;
    }

    parseProfileUpdates(body, data);

    const updated = await prisma.profile.upsert({
      where: { userId: session.user.id },
      update: data,
      create: buildDefaultProfileData(session.user.id, session.user.name || "مستخدم جديد", data),
    });

    return NextResponse.json({ success: true, profile: updated }, { status: 200 });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء حفظ التعديلات" }, { status: 500 });
  }
}
