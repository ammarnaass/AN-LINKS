import { prisma } from "@/shared/db";
import type { BatchReorderInput } from "../types/links.types";
import { resolvePlatformIdCached } from "./platform-lookup.helper";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { ALLOWED_BENTO_SPANS, parseSafeStyleField } from "./link-validation.helper";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioLinksProfileApiCopy } from "@/shared/i18n/utils/studio-links-profile-i18n";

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
  const { getActiveSubscription } = await import("@/shared/server");
  const sub = await getActiveSubscription(userId);
  if (sub.quotas.links.used >= sub.quotas.links.max) {
    return getStudioLinksProfileApiCopy(locale).linksMaxUnarchive(sub.quotas.links.max);
  }
  return null;
}
