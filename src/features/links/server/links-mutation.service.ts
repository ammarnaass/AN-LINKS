import { prisma } from "@/shared/db";
import type { UpdateLinkInput } from "@/features/links/types/links.types";
import { sanitizeUrl, sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { extractSpotifyEmbedUrl, extractYouTubeEmbedUrl } from "@/features/links/utils/media-embed";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import {
  ALLOWED_BENTO_SPANS,
  ALLOWED_LINK_TYPES,
  MAX_LINK_PIN_LENGTH,
  MAX_LINK_TITLE_LENGTH,
  parseOptionalDate,
  parseSafeStyleField,
  validateLinkScheduleRange,
} from "./link-validation.helper";
import { enforceLinkUnarchiveQuota } from "./links-route.helper";
import { resolvePlatformIdFromInput } from "./platform-lookup.helper";

/** Validates and updates a user-owned link record, enforcing quotas, schedules, and safe styles. */
export async function updateLinkById(id: string, userId: string, body: UpdateLinkInput, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const existing = await prisma.link.findFirst({ where: { id, userId } });
  if (!existing) return { ok: false as const, status: 404, error: t.linkNotFoundEdit };

  if (body.isArchived === false && existing.isArchived === true) {
    const quotaErr = await enforceLinkUnarchiveQuota(userId, locale);
    if (quotaErr) return { ok: false as const, status: 403, error: quotaErr };
  }
  if (typeof body.type === "string" && !ALLOWED_LINK_TYPES.has(body.type)) {
    return { ok: false as const, status: 400, error: t.linkTypeUnsupported };
  }

  let cleanTitle: string | undefined;
  if (typeof body.title === "string") {
    cleanTitle = body.title.trim();
    if (!cleanTitle) return { ok: false as const, status: 400, error: t.linkTitleReq };
    if (cleanTitle.length > MAX_LINK_TITLE_LENGTH) {
      return { ok: false as const, status: 400, error: t.linkTitleMax(MAX_LINK_TITLE_LENGTH) };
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
        return { ok: false as const, status: 400, error: checked.error || t.linkInvalidUrl };
      }
      cleanUrl = checked.normalizedUrl;
      if (targetType === "YOUTUBE" && !extractYouTubeEmbedUrl(cleanUrl)) {
        return { ok: false as const, status: 400, error: t.linkBadYoutube };
      }
      if (targetType === "SPOTIFY" && !extractSpotifyEmbedUrl(cleanUrl)) {
        return { ok: false as const, status: 400, error: t.linkBadSpotify };
      }
    }
  }

  let cleanThumb: string | null | undefined;
  if (typeof body.thumbnailUrl !== "undefined") {
    if (!body.thumbnailUrl) cleanThumb = null;
    else {
      const checked = sanitizeThumbnailUrl(body.thumbnailUrl);
      if (!checked.valid || !checked.normalizedUrl) {
        return { ok: false as const, status: 400, error: checked.error || t.linkBadThumb };
      }
      cleanThumb = checked.normalizedUrl;
    }
  }

  let cleanAbVariantUrl: string | null | undefined;
  if (typeof body.abVariantUrl !== "undefined") {
    if (!body.abVariantUrl || !body.abVariantUrl.trim()) cleanAbVariantUrl = null;
    else {
      const checkedVariant = sanitizeUrl(body.abVariantUrl);
      if (!checkedVariant.valid || !checkedVariant.normalizedUrl) {
        return { ok: false as const, status: 400, error: checkedVariant.error || t.linkBadVariant };
      }
      cleanAbVariantUrl = checkedVariant.normalizedUrl;
    }
  }

  let parsedStartVal: Date | null | undefined;
  if (typeof body.scheduledStart !== "undefined") {
    const parsedStart = parseOptionalDate(body.scheduledStart, "scheduledStart", locale);
    if (!parsedStart.valid) return { ok: false as const, status: 400, error: parsedStart.error };
    parsedStartVal = parsedStart.value;
  }
  let parsedEndVal: Date | null | undefined;
  if (typeof body.scheduledEnd !== "undefined") {
    const parsedEnd = parseOptionalDate(body.scheduledEnd, "scheduledEnd", locale);
    if (!parsedEnd.valid) return { ok: false as const, status: 400, error: parsedEnd.error };
    parsedEndVal = parsedEnd.value;
  }

  const rangeError = validateLinkScheduleRange(
    parsedStartVal !== undefined ? parsedStartVal : existing.scheduledStart,
    parsedEndVal !== undefined ? parsedEndVal : existing.scheduledEnd,
    locale
  );
  if (rangeError) return { ok: false as const, status: 400, error: rangeError };

  let cleanPin: string | null | undefined;
  if (typeof body.pinCode !== "undefined") {
    cleanPin = typeof body.pinCode === "string" && body.pinCode.trim() ? body.pinCode.trim() : null;
    if (cleanPin && cleanPin.length > MAX_LINK_PIN_LENGTH) {
      return { ok: false as const, status: 400, error: t.linkPinMax(MAX_LINK_PIN_LENGTH) };
    }
  }

  const bgCheck = parseSafeStyleField(body.customBgColor, "customBgColor", locale);
  const txtCheck = parseSafeStyleField(body.customTextColor, "customTextColor", locale);
  const brdCheck = parseSafeStyleField(body.customBorderColor, "customBorderColor", locale);
  const shdCheck = parseSafeStyleField(body.customShadow, "customShadow", locale);
  for (const check of [bgCheck, txtCheck, brdCheck, shdCheck]) {
    if (!check.valid) return { ok: false as const, status: 400, error: check.error };
  }

  const resolvedPlatformId =
    typeof body.platformId !== "undefined" ? await resolvePlatformIdFromInput(body.platformId) : undefined;

  const link = await prisma.link.update({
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

  return { ok: true as const, link };
}

/** Deletes a user-owned link and compactly reindexes remaining positions. */
export async function deleteLinkAndReindex(id: string, userId: string, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const existing = await prisma.link.findFirst({ where: { id, userId } });
  if (!existing) return { ok: false as const, status: 404, error: t.linkNotFoundDel };

  await prisma.$transaction(async (tx) => {
    await tx.link.delete({ where: { id } });
    const remaining = await tx.link.findMany({
      where: { userId },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });
    await Promise.all(
      remaining
        .filter((item, idx) => item.position !== idx)
        .map((item) => {
          const targetIdx = remaining.findIndex((r) => r.id === item.id);
          return tx.link.update({ where: { id: item.id }, data: { position: targetIdx } });
        })
    );
  });

  return { ok: true as const, message: t.linkDeletedOk, id };
}
