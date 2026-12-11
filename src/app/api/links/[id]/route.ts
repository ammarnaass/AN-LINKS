import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { UpdateLinkInput } from "@/features/links/types/links.types";
import { resolvePlatformIdFromInput } from "@/features/links/server/platform-lookup.helper";
import { enforceLinkUnarchiveQuota } from "@/features/links/server/links-route.helper";
import { sanitizeUrl, sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { ALLOWED_BENTO_SPANS, ALLOWED_LINK_TYPES, MAX_LINK_PIN_LENGTH, MAX_LINK_TITLE_LENGTH, parseOptionalDate, parseSafeStyleField, validateLinkScheduleRange } from "@/features/links/server/link-validation.helper";
import { extractYouTubeEmbedUrl, extractSpotifyEmbedUrl } from "@/features/links/utils/media-embed";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const body: UpdateLinkInput = await request.json();

    const existing = await prisma.link.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: t.linkNotFoundEdit }, { status: 404 });
    }

    if (body.isArchived === false && existing.isArchived === true) {
      const quotaErr = await enforceLinkUnarchiveQuota(session.user.id, locale);
      if (quotaErr) return NextResponse.json({ success: false, error: quotaErr }, { status: 403 });
    }

    if (typeof body.type === "string" && !ALLOWED_LINK_TYPES.has(body.type)) {
      return NextResponse.json({ success: false, error: t.linkTypeUnsupported }, { status: 400 });
    }

    let cleanTitle: string | undefined;
    if (typeof body.title === "string") {
      cleanTitle = body.title.trim();
      if (!cleanTitle) {
        return NextResponse.json({ success: false, error: t.linkTitleReq }, { status: 400 });
      }
      if (cleanTitle.length > MAX_LINK_TITLE_LENGTH) {
        return NextResponse.json({ success: false, error: t.linkTitleMax(MAX_LINK_TITLE_LENGTH) }, { status: 400 });
      }
    }

    const targetType = typeof body.type === "string" ? body.type : existing.type;
    let cleanUrl: string | undefined;
    if (typeof body.url === "string") {
      if (targetType === "HEADER") {
        cleanUrl = body.url.trim();
      } else {
        const checked = sanitizeUrl(body.url);
        if (!checked.valid || !checked.normalizedUrl) {
          return NextResponse.json({ success: false, error: checked.error || t.linkInvalidUrl }, { status: 400 });
        }
        cleanUrl = checked.normalizedUrl;
        if (targetType === "YOUTUBE" && !extractYouTubeEmbedUrl(cleanUrl)) {
          return NextResponse.json({ success: false, error: t.linkBadYoutube }, { status: 400 });
        }
        if (targetType === "SPOTIFY" && !extractSpotifyEmbedUrl(cleanUrl)) {
          return NextResponse.json({ success: false, error: t.linkBadSpotify }, { status: 400 });
        }
      }
    }

    let cleanThumb: string | null | undefined;
    if (typeof body.thumbnailUrl !== "undefined") {
      if (!body.thumbnailUrl) {
        cleanThumb = null;
      } else {
        const checked = sanitizeThumbnailUrl(body.thumbnailUrl);
        if (!checked.valid || !checked.normalizedUrl) {
          return NextResponse.json({ success: false, error: checked.error || t.linkBadThumb }, { status: 400 });
        }
        cleanThumb = checked.normalizedUrl;
      }
    }

    let cleanAbVariantUrl: string | null | undefined;
    if (typeof body.abVariantUrl !== "undefined") {
      if (!body.abVariantUrl || !body.abVariantUrl.trim()) {
        cleanAbVariantUrl = null;
      } else {
        const checkedVariant = sanitizeUrl(body.abVariantUrl);
        if (!checkedVariant.valid || !checkedVariant.normalizedUrl) {
          return NextResponse.json({ success: false, error: checkedVariant.error || t.linkBadVariant }, { status: 400 });
        }
        cleanAbVariantUrl = checkedVariant.normalizedUrl;
      }
    }

    let parsedStartVal: Date | null | undefined;
    if (typeof body.scheduledStart !== "undefined") {
      const parsedStart = parseOptionalDate(body.scheduledStart, "scheduledStart", locale);
      if (!parsedStart.valid) {
        return NextResponse.json({ success: false, error: parsedStart.error }, { status: 400 });
      }
      parsedStartVal = parsedStart.value;
    }

    let parsedEndVal: Date | null | undefined;
    if (typeof body.scheduledEnd !== "undefined") {
      const parsedEnd = parseOptionalDate(body.scheduledEnd, "scheduledEnd", locale);
      if (!parsedEnd.valid) {
        return NextResponse.json({ success: false, error: parsedEnd.error }, { status: 400 });
      }
      parsedEndVal = parsedEnd.value;
    }

    const effectiveStart = parsedStartVal !== undefined ? parsedStartVal : existing.scheduledStart;
    const effectiveEnd = parsedEndVal !== undefined ? parsedEndVal : existing.scheduledEnd;
    const rangeError = validateLinkScheduleRange(effectiveStart, effectiveEnd, locale);
    if (rangeError) {
      return NextResponse.json({ success: false, error: rangeError }, { status: 400 });
    }

    let cleanPin: string | null | undefined;
    if (typeof body.pinCode !== "undefined") {
      cleanPin = typeof body.pinCode === "string" && body.pinCode.trim() ? body.pinCode.trim() : null;
      if (cleanPin && cleanPin.length > MAX_LINK_PIN_LENGTH) {
        return NextResponse.json({ success: false, error: t.linkPinMax(MAX_LINK_PIN_LENGTH) }, { status: 400 });
      }
    }

    const resolvedPlatformId =
      typeof body.platformId !== "undefined"
        ? await resolvePlatformIdFromInput(body.platformId)
        : undefined;

    const bgCheck = parseSafeStyleField(body.customBgColor, "customBgColor", locale);
    const txtCheck = parseSafeStyleField(body.customTextColor, "customTextColor", locale);
    const brdCheck = parseSafeStyleField(body.customBorderColor, "customBorderColor", locale);
    const shdCheck = parseSafeStyleField(body.customShadow, "customShadow", locale);
    for (const check of [bgCheck, txtCheck, brdCheck, shdCheck]) {
      if (!check.valid) {
        return NextResponse.json({ success: false, error: check.error }, { status: 400 });
      }
    }

    const updated = await prisma.link.update({
      where: { id },
      data: {
        ...(cleanTitle !== undefined ? { title: cleanTitle } : {}),
        ...(cleanUrl !== undefined ? { url: cleanUrl } : {}),
        ...(typeof body.type === "string" ? { type: body.type } : {}),
        ...(typeof body.icon !== "undefined" ? { icon: body.icon } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(typeof body.isPinned === "boolean" ? { isPinned: body.isPinned } : {}),
        ...(typeof body.isArchived === "boolean" ? { isArchived: body.isArchived } : {}),
        ...(typeof body.platformId !== "undefined" ? { platformId: resolvedPlatformId } : {}),
        ...(typeof body.position === "number" ? { position: body.position } : {}),
        ...(typeof cleanThumb !== "undefined" ? { thumbnailUrl: cleanThumb } : {}),
        ...(bgCheck.value !== undefined ? { customBgColor: bgCheck.value } : {}),
        ...(txtCheck.value !== undefined ? { customTextColor: txtCheck.value } : {}),
        ...(brdCheck.value !== undefined ? { customBorderColor: brdCheck.value } : {}),
        ...(shdCheck.value !== undefined ? { customShadow: shdCheck.value } : {}),
        ...(typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan)
          ? { bentoSpan: body.bentoSpan }
          : {}),
        ...(parsedStartVal !== undefined ? { scheduledStart: parsedStartVal } : {}),
        ...(parsedEndVal !== undefined ? { scheduledEnd: parsedEndVal } : {}),
        ...(cleanPin !== undefined ? { pinCode: cleanPin } : {}),
        ...(typeof body.isSensitive === "boolean" ? { isSensitive: body.isSensitive } : {}),
        ...(typeof body.abTestEnabled === "boolean" ? { abTestEnabled: body.abTestEnabled } : {}),
        ...(typeof body.abVariantTitle !== "undefined"
          ? { abVariantTitle: body.abVariantTitle ? body.abVariantTitle.trim() : null }
          : {}),
        ...(typeof cleanAbVariantUrl !== "undefined" ? { abVariantUrl: cleanAbVariantUrl } : {}),
      },
      include: { platform: true },
    });

    return NextResponse.json({ success: true, link: updated });
  } catch (error) {
    console.error("Patch link error:", error);
    return NextResponse.json({ success: false, error: t.linkUpdateErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.link.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: t.linkNotFoundDel }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.link.delete({ where: { id } });
      const remaining = await tx.link.findMany({
        where: { userId: session.user.id },
        orderBy: { position: "asc" },
        select: { id: true, position: true },
      });
      const reindexOps = remaining
        .filter((item, idx) => item.position !== idx)
        .map((item) => {
          const targetIdx = remaining.findIndex((r) => r.id === item.id);
          return tx.link.update({ where: { id: item.id }, data: { position: targetIdx } });
        });
      await Promise.all(reindexOps);
    });

    return NextResponse.json({ success: true, message: t.linkDeletedOk, id });
  } catch (error) {
    console.error("Delete link error:", error);
    return NextResponse.json({ success: false, error: t.linkDeleteErr }, { status: 500 });
  }
}

