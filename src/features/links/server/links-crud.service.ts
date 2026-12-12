import { prisma } from "@/shared/db";
import type { BatchReorderInput, CreateLinkInput } from "@/features/links/types/links.types";
import { getActiveSubscription } from "@/features/settings/server";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import { ALLOWED_BENTO_SPANS, MAX_BATCH_LINKS, MAX_BATCH_SOCIALS } from "./link-validation.helper";
import { resolvePlatformIdCached, resolvePlatformIdFromInput } from "./platform-lookup.helper";
import { prepareBatchLinkOps, serializePlatform, validateCreateLinkBody } from "./links-route.helper";

/** Returns formatted links and social links owned by the authenticated user. */
export async function getUserLinksAndSocials(userId: string) {
  const [links, socials] = await Promise.all([
    prisma.link.findMany({ where: { userId }, orderBy: { position: "asc" }, include: { platform: true } }),
    prisma.socialLink.findMany({ where: { userId }, orderBy: { position: "asc" }, include: { platform: true } }),
  ]);

  const formattedLinks = links.map((l) => ({
    id: l.id,
    userId: l.userId,
    title: l.title,
    url: l.url,
    type: l.type,
    icon: l.icon,
    position: l.position,
    isActive: l.isActive,
    isPinned: l.isPinned,
    isArchived: l.isArchived,
    platformId: l.platformId,
    platform: serializePlatform(l.platform),
    clicks: l.clicksCount,
    clicksCount: l.clicksCount,
    createdAt: l.createdAt.toISOString(),
    thumbnailUrl: l.thumbnailUrl,
    customBgColor: l.customBgColor,
    customTextColor: l.customTextColor,
    customBorderColor: l.customBorderColor,
    customShadow: l.customShadow,
    bentoSpan: l.bentoSpan,
    scheduledStart: l.scheduledStart ? l.scheduledStart.toISOString() : null,
    scheduledEnd: l.scheduledEnd ? l.scheduledEnd.toISOString() : null,
    pinCode: l.pinCode,
    isSensitive: l.isSensitive,
    abTestEnabled: l.abTestEnabled,
    abVariantTitle: l.abVariantTitle,
    abVariantUrl: l.abVariantUrl,
    abClicksA: l.abClicksA,
    abClicksB: l.abClicksB,
  }));

  const formattedSocials = socials.map((s) => ({
    id: s.id,
    network: s.network,
    url: s.url,
    position: s.position,
    platformId: s.platformId,
    platform: serializePlatform(s.platform),
  }));

  return { links: formattedLinks, socials: formattedSocials };
}

/** Validates, checks link quota, and creates a new link at the next position. */
export async function createLinkForUser(userId: string, body: CreateLinkInput, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const v = validateCreateLinkBody(body, locale);
  if (!v.ok) return { ok: false as const, status: 400, error: v.error };

  if (!body.isArchived && typeof prisma.userSubscription?.findUnique === "function") {
    const sub = await getActiveSubscription(userId);
    if (sub.quotas.links.used >= sub.quotas.links.max) {
      return { ok: false as const, status: 403, error: t.linksMaxQuota(sub.quotas.links.max) };
    }
  }

  const resolvedPlatformId = await resolvePlatformIdFromInput(body.platformId);
  const link = await prisma.$transaction(async (tx) => {
    const agg = await tx.link.aggregate({ where: { userId }, _max: { position: true } });
    const nextPosition = typeof agg._max.position === "number" ? agg._max.position + 1 : 0;

    return tx.link.create({
      data: {
        userId,
        title: v.cleanTitle,
        url: v.cleanUrl,
        type: v.linkType,
        icon: body.icon || null,
        position: nextPosition,
        isActive: true,
        isPinned: body.isPinned ?? false,
        isArchived: body.isArchived ?? false,
        platformId: resolvedPlatformId,
        thumbnailUrl: v.cleanThumb,
        customBgColor: v.customBgColor,
        customTextColor: v.customTextColor,
        customBorderColor: v.customBorderColor,
        customShadow: v.customShadow,
        bentoSpan: typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan) ? body.bentoSpan : "1x1",
        scheduledStart: v.scheduledStart,
        scheduledEnd: v.scheduledEnd,
        pinCode: v.cleanPin,
        isSensitive: body.isSensitive ?? false,
        abTestEnabled: Boolean(body.abTestEnabled),
        abVariantTitle: body.abVariantTitle?.trim() || null,
        abVariantUrl: v.cleanAbVariantUrl,
      },
      include: { platform: true },
    });
  });

  return { ok: true as const, link };
}

/** Validates quotas/URLs and atomically applies batch link and social updates. */
export async function batchReorderLinksAndSocials(userId: string, body: BatchReorderInput, locale: Locale) {
  const t = getStudioApiCopy(locale);
  const ops = [];
  const platformCache = new Map<string, string | null>();

  if (Array.isArray(body.links)) {
    if (body.links.length > MAX_BATCH_LINKS) {
      return { ok: false as const, status: 400, error: t.linksBatchMax(MAX_BATCH_LINKS) };
    }
    const batch = await prepareBatchLinkOps(userId, body.links, platformCache, locale);
    if (!batch.ok) return { ok: false as const, status: 400, error: batch.error };
    ops.push(...batch.ops);
  }

  if (Array.isArray(body.socials)) {
    if (body.socials.length > MAX_BATCH_SOCIALS) {
      return { ok: false as const, status: 400, error: t.socialsBatchMax(MAX_BATCH_SOCIALS) };
    }
    if (typeof prisma.userSubscription?.findUnique === "function") {
      const sub = await getActiveSubscription(userId);
      if (body.socials.length > sub.quotas.socials.max) {
        return { ok: false as const, status: 403, error: t.socialsPlanMax(sub.quotas.socials.max) };
      }
    }
    const resolvedSocials = [];
    for (let idx = 0; idx < body.socials.length; idx++) {
      const s = body.socials[idx];
      const checkedSocialUrl = sanitizeUrl(s.url);
      if (!checkedSocialUrl.valid || !checkedSocialUrl.normalizedUrl) {
        return { ok: false as const, status: 400, error: checkedSocialUrl.error || t.socialBadUrl };
      }
      resolvedSocials.push({
        userId,
        network: s.network,
        url: checkedSocialUrl.normalizedUrl,
        position: s.position ?? idx,
        platformId: await resolvePlatformIdCached(s.platformId || s.network, platformCache),
      });
    }
    ops.push(prisma.socialLink.deleteMany({ where: { userId } }));
    if (resolvedSocials.length > 0) ops.push(prisma.socialLink.createMany({ data: resolvedSocials }));
  }

  await prisma.$transaction(ops);
  const socials = Array.isArray(body.socials)
    ? await prisma.socialLink.findMany({ where: { userId }, orderBy: { position: "asc" }, include: { platform: true } })
    : undefined;
  return { ok: true as const, message: t.linksOrderOk, ...(socials ? { socials } : {}) };
}
