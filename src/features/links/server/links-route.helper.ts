import { prisma } from "@/shared/db";
import { BatchReorderInput, CreateLinkInput } from "@/features/links/types/links.types";
import { resolvePlatformIdCached } from "@/features/links/server/platform-lookup.helper";
import { sanitizeUrl, sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import {
  ALLOWED_BENTO_SPANS,
  ALLOWED_LINK_TYPES,
  MAX_LINK_PIN_LENGTH,
  MAX_LINK_TITLE_LENGTH,
  parseOptionalDate,
  parseSafeStyleField,
  validateLinkScheduleRange,
} from "@/features/links/server/link-validation.helper";
import { extractYouTubeEmbedUrl, extractSpotifyEmbedUrl } from "@/features/links/utils/media-embed";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioLinksProfileApiCopy } from "@/shared/i18n/utils/studio-links-profile-i18n";

export function serializePlatform(platform: {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  category: string;
  defaultIcon: string | null;
  brandColor: string | null;
  domainPattern: string | null;
  urlPlaceholder: string | null;
  isEnabled: boolean;
  isVerified: boolean;
  sortOrder: number;
} | null) {
  if (!platform) return null;
  return {
    id: platform.id,
    slug: platform.slug,
    nameAr: platform.nameAr,
    nameEn: platform.nameEn,
    category: platform.category,
    defaultIcon: platform.defaultIcon,
    brandColor: platform.brandColor,
    domainPattern: platform.domainPattern,
    urlPlaceholder: platform.urlPlaceholder,
    isEnabled: platform.isEnabled,
    isVerified: platform.isVerified,
    sortOrder: platform.sortOrder,
  };
}

export function validateCreateLinkBody(body: CreateLinkInput, locale: Locale = "ar") {
  const t = getStudioLinksProfileApiCopy(locale);
  const cleanTitle = typeof body.title === "string" ? body.title.trim() : "";
  if (!cleanTitle || !body.url?.trim()) {
    return { ok: false as const, error: t.linkTitleAndUrlReq };
  }
  if (cleanTitle.length > MAX_LINK_TITLE_LENGTH) {
    return { ok: false as const, error: t.linkTitleMax(MAX_LINK_TITLE_LENGTH) };
  }
  const linkType = typeof body.type === "string" ? body.type : "LINK";
  if (!ALLOWED_LINK_TYPES.has(linkType)) {
    return { ok: false as const, error: t.linkTypeUnsupported };
  }

  let cleanUrl = body.url.trim();
  if (linkType !== "HEADER") {
    const checked = sanitizeUrl(body.url);
    if (!checked.valid || !checked.normalizedUrl) {
      return { ok: false as const, error: checked.error || t.linkInvalidUrl };
    }
    cleanUrl = checked.normalizedUrl;
    if (linkType === "YOUTUBE" && !extractYouTubeEmbedUrl(cleanUrl)) {
      return { ok: false as const, error: t.linkBadYoutube };
    }
    if (linkType === "SPOTIFY" && !extractSpotifyEmbedUrl(cleanUrl)) {
      return { ok: false as const, error: t.linkBadSpotify };
    }
  }

  let cleanThumb: string | null = null;
  if (body.thumbnailUrl) {
    const checkedThumb = sanitizeThumbnailUrl(body.thumbnailUrl);
    if (!checkedThumb.valid || !checkedThumb.normalizedUrl) {
      return { ok: false as const, error: checkedThumb.error || t.linkBadThumb };
    }
    cleanThumb = checkedThumb.normalizedUrl;
  }

  let cleanAbVariantUrl: string | null = null;
  if (body.abVariantUrl?.trim()) {
    const checkedVariant = sanitizeUrl(body.abVariantUrl);
    if (!checkedVariant.valid || !checkedVariant.normalizedUrl) {
      return { ok: false as const, error: checkedVariant.error || t.linkBadVariant };
    }
    cleanAbVariantUrl = checkedVariant.normalizedUrl;
  }

  const parsedStart = parseOptionalDate(body.scheduledStart, "scheduledStart", locale);
  if (!parsedStart.valid) return { ok: false as const, error: parsedStart.error };
  const parsedEnd = parseOptionalDate(body.scheduledEnd, "scheduledEnd", locale);
  if (!parsedEnd.valid) return { ok: false as const, error: parsedEnd.error };
  const rangeError = validateLinkScheduleRange(parsedStart.value, parsedEnd.value, locale);
  if (rangeError) return { ok: false as const, error: rangeError };

  const cleanPin = typeof body.pinCode === "string" && body.pinCode.trim() ? body.pinCode.trim() : null;
  if (cleanPin && cleanPin.length > MAX_LINK_PIN_LENGTH) {
    return { ok: false as const, error: t.linkPinMax(MAX_LINK_PIN_LENGTH) };
  }

  const bgColorCheck = parseSafeStyleField(body.customBgColor, "customBgColor", locale);
  const textColorCheck = parseSafeStyleField(body.customTextColor, "customTextColor", locale);
  const borderColorCheck = parseSafeStyleField(body.customBorderColor, "customBorderColor", locale);
  const shadowCheck = parseSafeStyleField(body.customShadow, "customShadow", locale);
  for (const check of [bgColorCheck, textColorCheck, borderColorCheck, shadowCheck]) {
    if (!check.valid) return { ok: false as const, error: check.error };
  }

  return {
    ok: true as const,
    cleanTitle,
    linkType,
    cleanUrl,
    cleanThumb,
    cleanAbVariantUrl,
    scheduledStart: parsedStart.value,
    scheduledEnd: parsedEnd.value,
    cleanPin,
    customBgColor: bgColorCheck.value ?? null,
    customTextColor: textColorCheck.value ?? null,
    customBorderColor: borderColorCheck.value ?? null,
    customShadow: shadowCheck.value ?? null,
  };
}

export async function prepareBatchLinkOps(
  userId: string,
  links: NonNullable<BatchReorderInput["links"]>,
  platformCache: Map<string, string | null>,
  locale: Locale = "ar"
) {
  const t = getStudioLinksProfileApiCopy(locale);
  const ops = [];
  for (const item of links) {
    if (!Number.isInteger(item.position) || item.position < 0) {
      return { ok: false as const, error: t.linkBadPosition };
    }
    let safeThumb: string | null | undefined = undefined;
    if (item.thumbnailUrl !== undefined) {
      if (!item.thumbnailUrl) {
        safeThumb = null;
      } else {
        const checkedThumb = sanitizeThumbnailUrl(item.thumbnailUrl);
        if (!checkedThumb.valid || !checkedThumb.normalizedUrl) {
          return { ok: false as const, error: checkedThumb.error || t.linkBadThumb };
        }
        safeThumb = checkedThumb.normalizedUrl;
      }
    }
    const bgCheck = parseSafeStyleField(item.customBgColor, "customBgColor", locale);
    const txtCheck = parseSafeStyleField(item.customTextColor, "customTextColor", locale);
    const brdCheck = parseSafeStyleField(item.customBorderColor, "customBorderColor", locale);
    const shdCheck = parseSafeStyleField(item.customShadow, "customShadow", locale);
    for (const check of [bgCheck, txtCheck, brdCheck, shdCheck]) {
      if (!check.valid) return { ok: false as const, error: check.error };
    }
    const resolvedBatchPlatformId =
      item.platformId !== undefined ? await resolvePlatformIdCached(item.platformId, platformCache) : undefined;
    ops.push(
      prisma.link.updateMany({
        where: { id: item.id, userId },
        data: {
          position: item.position,
          ...(typeof item.isActive === "boolean" ? { isActive: item.isActive } : {}),
          ...(typeof item.isPinned === "boolean" ? { isPinned: item.isPinned } : {}),
          ...(typeof item.isArchived === "boolean" ? { isArchived: item.isArchived } : {}),
          ...(resolvedBatchPlatformId !== undefined ? { platformId: resolvedBatchPlatformId } : {}),
          ...(safeThumb !== undefined ? { thumbnailUrl: safeThumb } : {}),
          ...(bgCheck.value !== undefined ? { customBgColor: bgCheck.value } : {}),
          ...(txtCheck.value !== undefined ? { customTextColor: txtCheck.value } : {}),
          ...(brdCheck.value !== undefined ? { customBorderColor: brdCheck.value } : {}),
          ...(shdCheck.value !== undefined ? { customShadow: shdCheck.value } : {}),
          ...(typeof item.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(item.bentoSpan)
            ? { bentoSpan: item.bentoSpan }
            : {}),
        },
      })
    );
  }
  return { ok: true as const, ops };
}

export async function enforceLinkUnarchiveQuota(userId: string, locale: Locale = "ar"): Promise<string | null> {
  if (typeof prisma.userSubscription?.findUnique !== "function") return null;
  const { getActiveSubscription } = await import("@/features/settings/server/subscription.service");
  const sub = await getActiveSubscription(userId);
  if (sub.quotas.links.used >= sub.quotas.links.max) {
    return getStudioLinksProfileApiCopy(locale).linksMaxUnarchive(sub.quotas.links.max);
  }
  return null;
}
