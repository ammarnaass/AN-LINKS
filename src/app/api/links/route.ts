import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { CreateLinkInput, BatchReorderInput } from "@/features/links/types/links.types";
import { resolvePlatformIdFromInput, resolvePlatformIdCached } from "@/features/links/server/platform-lookup.helper";
import { getActiveSubscription } from "@/features/settings/server/subscription.service";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import { ALLOWED_BENTO_SPANS, MAX_BATCH_LINKS, MAX_BATCH_SOCIALS } from "@/features/links/server/link-validation.helper";
import { prepareBatchLinkOps, serializePlatform, validateCreateLinkBody } from "@/features/links/server/links-route.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const [links, socials] = await Promise.all([
      prisma.link.findMany({
        where: { userId: session.user.id },
        orderBy: { position: "asc" },
        include: { platform: true },
      }),
      prisma.socialLink.findMany({
        where: { userId: session.user.id },
        orderBy: { position: "asc" },
        include: { platform: true },
      }),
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

    return NextResponse.json({
      success: true,
      links: formattedLinks,
      socials: socials.map((s) => ({
        id: s.id,
        network: s.network,
        url: s.url,
        position: s.position,
        platformId: s.platformId,
        platform: serializePlatform(s.platform),
      })),
    });
  } catch (error) {
    console.error("Fetch links error:", error);
    return NextResponse.json({ success: false, error: t.linksFetchErr }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body: CreateLinkInput = await request.json();
    const v = validateCreateLinkBody(body, locale);
    if (!v.ok) {
      return NextResponse.json({ success: false, error: v.error }, { status: 400 });
    }

    if (!body.isArchived && typeof prisma.userSubscription?.findUnique === "function") {
      const sub = await getActiveSubscription(session.user.id);
      if (sub.quotas.links.used >= sub.quotas.links.max) {
        return NextResponse.json(
          {
            success: false,
            error: t.linksMaxQuota(sub.quotas.links.max),
          },
          { status: 403 }
        );
      }
    }

    const resolvedPlatformId = await resolvePlatformIdFromInput(body.platformId);

    const newLink = await prisma.$transaction(async (tx) => {
      const agg = await tx.link.aggregate({
        where: { userId: session.user.id },
        _max: { position: true },
      });
      const nextPosition = typeof agg._max.position === "number" ? agg._max.position + 1 : 0;

      return tx.link.create({
        data: {
          userId: session.user.id,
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
          bentoSpan:
            typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan)
              ? body.bentoSpan
              : "1x1",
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

    return NextResponse.json({ success: true, link: newLink }, { status: 201 });
  } catch (error) {
    console.error("Create link error:", error);
    return NextResponse.json({ success: false, error: t.linkCreateErr }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body: BatchReorderInput = await request.json();
    const ops = [];
    const platformCache = new Map<string, string | null>();

    if (Array.isArray(body.links)) {
      if (body.links.length > MAX_BATCH_LINKS) {
        return NextResponse.json(
          { success: false, error: t.linksBatchMax(MAX_BATCH_LINKS) },
          { status: 400 }
        );
      }
      const batch = await prepareBatchLinkOps(session.user.id, body.links, platformCache, locale);
      if (!batch.ok) {
        return NextResponse.json({ success: false, error: batch.error }, { status: 400 });
      }
      ops.push(...batch.ops);
    }

    if (Array.isArray(body.socials)) {
      if (body.socials.length > MAX_BATCH_SOCIALS) {
        return NextResponse.json(
          { success: false, error: t.socialsBatchMax(MAX_BATCH_SOCIALS) },
          { status: 400 }
        );
      }
      if (typeof prisma.userSubscription?.findUnique === "function") {
        const sub = await getActiveSubscription(session.user.id);
        if (body.socials.length > sub.quotas.socials.max) {
          return NextResponse.json(
            { success: false, error: t.socialsPlanMax(sub.quotas.socials.max) },
            { status: 403 }
          );
        }
      }
      const resolvedSocials = [];
      for (let idx = 0; idx < body.socials.length; idx++) {
        const s = body.socials[idx];
        const checkedSocialUrl = sanitizeUrl(s.url);
        if (!checkedSocialUrl.valid || !checkedSocialUrl.normalizedUrl) {
          return NextResponse.json({ success: false, error: checkedSocialUrl.error || t.socialBadUrl }, { status: 400 });
        }
        resolvedSocials.push({
          userId: session.user.id,
          network: s.network,
          url: checkedSocialUrl.normalizedUrl,
          position: s.position ?? idx,
          platformId: await resolvePlatformIdCached(s.platformId || s.network, platformCache),
        });
      }
      ops.push(prisma.socialLink.deleteMany({ where: { userId: session.user.id } }));
      if (resolvedSocials.length > 0) {
        ops.push(prisma.socialLink.createMany({ data: resolvedSocials }));
      }
    }

    await prisma.$transaction(ops);
    const socials = Array.isArray(body.socials)
      ? await prisma.socialLink.findMany({
          where: { userId: session.user.id },
          orderBy: { position: "asc" },
          include: { platform: true },
        })
      : undefined;
    return NextResponse.json({ success: true, message: t.linksOrderOk, ...(socials ? { socials } : {}) });
  } catch (error) {
    console.error("Batch update links error:", error);
    return NextResponse.json({ success: false, error: t.linksOrderErr }, { status: 500 });
  }
}
