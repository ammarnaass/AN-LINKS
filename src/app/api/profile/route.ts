import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { parseSafeStyleField } from "@/features/links/server/link-validation.helper";
import { getCreatorQuotaEntitlements, isAdvancedProfilePatch } from "@/features/subscriptions/server";
import {
  buildDefaultProfileData,
  parseProfileUpdates,
  validateAndExtractCustomBackground,
  validateProfileEnums,
} from "@/features/appearance/server/profile-validation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorizedLogin }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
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
    return NextResponse.json({ success: false, error: t.profileFetchErr }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);
  const newUserFallback =
    locale === "en" ? "New User" : locale === "fr" ? "Nouvel utilisateur" : "مستخدم جديد";

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorizedLogin }, { status: 401 });
    }

    const body = await request.json();
    const subApi = (prisma as { userSubscription?: { findUnique?: unknown } }).userSubscription;
    if (
      session.user.role !== "ADMIN" &&
      typeof subApi?.findUnique === "function" &&
      isAdvancedProfilePatch(body as Record<string, unknown>)
    ) {
      const quotas = await getCreatorQuotaEntitlements(session.user.id);
      if (!quotas.allowAdvancedThemes) {
        return NextResponse.json(
          { success: false, error: t.profileAdvancedThemePaid },
          { status: 403 }
        );
      }
    }
    const enumError = validateProfileEnums(body, locale);
    if (enumError) {
      return NextResponse.json({ success: false, error: enumError }, { status: 400 });
    }

    if (body.accentColor !== undefined && (typeof body.accentColor !== "string" || !/^#([0-9a-fA-F]{3,8})$/.test(body.accentColor.trim()))) {
      return NextResponse.json({ success: false, error: t.profileBadAccent }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        data.avatarUrl = null;
      } else {
        const avatarCheck = sanitizeThumbnailUrl(body.avatarUrl);
        if (!avatarCheck.valid || !avatarCheck.normalizedUrl) {
          return NextResponse.json({ success: false, error: avatarCheck.error || t.profileBadAvatar }, { status: 400 });
        }
        data.avatarUrl = avatarCheck.normalizedUrl;
      }
    }

    for (const styleField of ["avatarBorderColor", "badgeColor", "badgeIcon"] as const) {
      if (body[styleField] !== undefined) {
        const check = parseSafeStyleField(body[styleField], styleField);
        if (!check.valid) {
          return NextResponse.json({ success: false, error: check.error || t.profileBadStyle }, { status: 400 });
        }
        data[styleField] = check.value ?? null;
      }
    }

    if (body.customBackground !== undefined) {
      const bgResult = validateAndExtractCustomBackground(body.customBackground, locale);
      if (bgResult.error) {
        return NextResponse.json({ success: false, error: bgResult.error }, { status: 400 });
      }
      data.customBackground = bgResult.value;
    }

    parseProfileUpdates(body, data);

    const updated = await prisma.profile.upsert({
      where: { userId: session.user.id },
      update: data,
      create: buildDefaultProfileData(session.user.id, session.user.name || newUserFallback, data),
    });

    return NextResponse.json({ success: true, profile: updated }, { status: 200 });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ success: false, error: t.profileSaveErr }, { status: 500 });
  }
}
