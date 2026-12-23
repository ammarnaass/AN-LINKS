import { prisma } from "@/shared/db";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { validateAppearanceConfigPatch } from "@/shared/utils/appearance-config.schema";
import { parseSafeStyleField } from "@/features/links/server";
import { getCreatorQuotaEntitlements, isAdvancedProfilePatch } from "@/shared/server";
import {
  buildDefaultProfileData,
  parseProfileUpdates,
  validateAndExtractCustomBackground,
  validateProfileEnums,
} from "@/features/appearance/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";

/** Load or provision default creator profile combined with email/username/role and preview metadata. */
export async function getCreatorProfileForSettings(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!user) return null;
  const profile =
    user.profile ||
    (await prisma.profile.upsert({
      where: { userId },
      update: {},
      create: buildDefaultProfileData(user.id, user.username),
    }));

  const prodApi = (prisma as { digitalProduct?: { count?: unknown; findMany?: unknown } }).digitalProduct;
  const svcApi = (prisma as { consultationService?: { count?: unknown } }).consultationService;
  const subApi = (prisma as { userSubscription?: { findUnique?: unknown } }).userSubscription;

  const [productsCount, previewProducts, servicesCount, quotas] = await Promise.all([
    typeof prodApi?.count === "function"
      ? prisma.digitalProduct.count({ where: { creatorId: userId, isActive: true } }).catch(() => 0)
      : Promise.resolve(0),
    typeof prodApi?.findMany === "function"
      ? prisma.digitalProduct
          .findMany({
            where: { creatorId: userId, isActive: true },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: { id: true, title: true, price: true, currency: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
    typeof svcApi?.count === "function"
      ? prisma.consultationService.count({ where: { creatorId: userId, isActive: true } }).catch(() => 0)
      : Promise.resolve(0),
    typeof subApi?.findUnique === "function"
      ? getCreatorQuotaEntitlements(userId).catch(() => null)
      : Promise.resolve(null),
  ]);

  const isAdmin = user.role === "ADMIN";
  return {
    ...profile,
    email: user.email,
    username: user.username,
    role: user.role,
    previewMeta: {
      productsCount,
      previewProducts,
      servicesCount,
      newsletterEnabled: profile.newsletterEnabled ?? true,
      newsletterTitle: profile.newsletterTitle ?? null,
      allowRemoveBranding: isAdmin || Boolean(quotas?.allowRemoveBranding),
      allowAiCopilot: isAdmin || Boolean(quotas?.allowAiCopilot),
    },
  };
}

/** Validate quotas, enums, URLs, background styles, and upsert creator profile updates. */
export async function updateCreatorProfileWithValidation(params: {
  userId: string;
  userRole: string | undefined;
  userName: string | null | undefined;
  body: Record<string, unknown>;
  locale: Locale;
  copy: {
    profileAdvancedThemePaid: string;
    profileBadAccent: string;
    profileBadAvatar: string;
    profileBadStyle: string;
  };
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { userId, userRole, userName, body, locale, copy } = params;
  const newUserFallback = locale === "en" ? "New User" : locale === "fr" ? "Nouvel utilisateur" : "مستخدم جديد";
  const subApi = (prisma as { userSubscription?: { findUnique?: unknown } }).userSubscription;

  if (
    userRole !== "ADMIN" &&
    typeof subApi?.findUnique === "function" &&
    isAdvancedProfilePatch(body)
  ) {
    const quotas = await getCreatorQuotaEntitlements(userId);
    if (!quotas.allowAdvancedThemes) {
      return { status: 403, body: { success: false, error: copy.profileAdvancedThemePaid } };
    }
  }

  const enumError = validateProfileEnums(body, locale);
  if (enumError) return { status: 400, body: { success: false, error: enumError } };

  if (body.accentColor !== undefined && (typeof body.accentColor !== "string" || !/^#([0-9a-fA-F]{3,8})$/.test(body.accentColor.trim()))) {
    return { status: 400, body: { success: false, error: copy.profileBadAccent } };
  }

  const data: Record<string, unknown> = {};
  if (body.avatarUrl !== undefined) {
    if (body.avatarUrl === null || body.avatarUrl === "") data.avatarUrl = null;
    else {
      const avatarCheck = sanitizeThumbnailUrl(String(body.avatarUrl));
      if (!avatarCheck.valid || !avatarCheck.normalizedUrl) {
        return { status: 400, body: { success: false, error: avatarCheck.error || copy.profileBadAvatar } };
      }
      data.avatarUrl = avatarCheck.normalizedUrl;
    }
  }

  for (const styleField of ["avatarBorderColor", "badgeColor", "badgeIcon"] as const) {
    if (body[styleField] !== undefined) {
      const check = parseSafeStyleField(body[styleField], styleField);
      if (!check.valid) return { status: 400, body: { success: false, error: check.error || copy.profileBadStyle } };
      data[styleField] = check.value ?? null;
    }
  }

  if (body.customBackground !== undefined) {
    const bgResult = validateAndExtractCustomBackground(String(body.customBackground), locale);
    if (bgResult.error) return { status: 400, body: { success: false, error: bgResult.error } };
    data.customBackground = bgResult.value;
  }

  if (body.appearanceConfig !== undefined) {
    const acCheck = validateAppearanceConfigPatch(body.appearanceConfig);
    if (!acCheck.valid) {
      return { status: 400, body: { success: false, error: acCheck.error } };
    }
    if (acCheck.value && userRole !== "ADMIN" && typeof subApi?.findUnique === "function") {
      const quotas = await getCreatorQuotaEntitlements(userId).catch(() => null);
      if (quotas && !quotas.allowRemoveBranding && acCheck.value.showFooterBranding === false) {
        acCheck.value.showFooterBranding = true;
      }
      if (quotas && !quotas.allowAiCopilot && acCheck.value.showAiCopilot === true) {
        acCheck.value.showAiCopilot = false;
      }
    }
    data.appearanceConfig = acCheck.value;
  }

  parseProfileUpdates(body, data);
  const updated = await prisma.profile.upsert({
    where: { userId },
    update: data,
    create: buildDefaultProfileData(userId, userName || newUserFallback, data),
  });
  return { status: 200, body: { success: true, profile: updated } };
}
