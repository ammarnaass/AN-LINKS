import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { CreateLinkInput, BatchReorderInput } from "@/features/links/types/links.types";
import { resolvePlatformIdFromInput } from "@/features/links/server/platform-lookup.helper";

const ALLOWED_BENTO_SPANS = new Set(["1x1", "2x1", "1x2", "2x2"]);

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const [links, socials] = await Promise.all([
      prisma.link.findMany({
        where: { userId: session.user.id },
        orderBy: { position: "asc" },
        include: {
          platform: true,
        },
      }),
      prisma.socialLink.findMany({
        where: { userId: session.user.id },
        orderBy: { position: "asc" },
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
      platform: l.platform
        ? {
            id: l.platform.id,
            slug: l.platform.slug,
            nameAr: l.platform.nameAr,
            nameEn: l.platform.nameEn,
            category: l.platform.category,
            defaultIcon: l.platform.defaultIcon,
            brandColor: l.platform.brandColor,
            domainPattern: l.platform.domainPattern,
            urlPlaceholder: l.platform.urlPlaceholder,
            isEnabled: l.platform.isEnabled,
            isVerified: l.platform.isVerified,
            sortOrder: l.platform.sortOrder,
          }
        : null,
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
      })),
    });
  } catch (error) {
    console.error("Fetch links error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب الروابط" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body: CreateLinkInput = await request.json();
    if (!body.title?.trim() || !body.url?.trim()) {
      return NextResponse.json({ success: false, error: "عنوان الرابط والرابط مطلوبان" }, { status: 400 });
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
          title: body.title.trim(),
          url: body.url.trim(),
          type: typeof body.type === "string" ? body.type : "LINK",
          icon: body.icon || null,
          position: nextPosition,
          isActive: true,
          isPinned: body.isPinned ?? false,
          isArchived: body.isArchived ?? false,
          platformId: resolvedPlatformId,
          thumbnailUrl: body.thumbnailUrl || null,
          customBgColor: body.customBgColor || null,
          customTextColor: body.customTextColor || null,
          customBorderColor: body.customBorderColor || null,
          customShadow: body.customShadow || null,
          bentoSpan:
            typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan)
              ? body.bentoSpan
              : "1x1",
          scheduledStart: body.scheduledStart ? new Date(body.scheduledStart) : null,
          scheduledEnd: body.scheduledEnd ? new Date(body.scheduledEnd) : null,
          pinCode: body.pinCode?.trim() || null,
          isSensitive: body.isSensitive ?? false,
          abTestEnabled: Boolean(body.abTestEnabled),
          abVariantTitle: body.abVariantTitle?.trim() || null,
          abVariantUrl: body.abVariantUrl?.trim() || null,
        },
        include: {
          platform: true,
        },
      });
    });

    return NextResponse.json({ success: true, link: newLink }, { status: 201 });
  } catch (error) {
    console.error("Create link error:", error);
    return NextResponse.json({ success: false, error: "فشل إنشاء الرابط" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body: BatchReorderInput = await request.json();
    const ops = [];

    if (Array.isArray(body.links)) {
      for (const item of body.links) {
        ops.push(
          prisma.link.updateMany({
            where: { id: item.id, userId: session.user.id },
            data: {
              position: item.position,
              ...(typeof item.isActive === "boolean" ? { isActive: item.isActive } : {}),
              ...(typeof item.isPinned === "boolean" ? { isPinned: item.isPinned } : {}),
              ...(typeof item.isArchived === "boolean" ? { isArchived: item.isArchived } : {}),
              ...(item.platformId !== undefined ? { platformId: item.platformId } : {}),
              ...(item.thumbnailUrl !== undefined ? { thumbnailUrl: item.thumbnailUrl } : {}),
              ...(item.customBgColor !== undefined ? { customBgColor: item.customBgColor } : {}),
              ...(item.customTextColor !== undefined ? { customTextColor: item.customTextColor } : {}),
              ...(item.customBorderColor !== undefined ? { customBorderColor: item.customBorderColor } : {}),
              ...(item.customShadow !== undefined ? { customShadow: item.customShadow } : {}),
              ...(item.bentoSpan !== undefined ? { bentoSpan: item.bentoSpan || "1x1" } : {}),
            },
          })
        );
      }
    }

    if (Array.isArray(body.socials)) {
      const resolvedSocials = await Promise.all(
        body.socials.map(async (s, idx) => ({
          userId: session.user.id,
          network: s.network,
          url: s.url,
          position: s.position ?? idx,
          platformId: await resolvePlatformIdFromInput(s.platformId || s.network),
        }))
      );
      ops.push(prisma.socialLink.deleteMany({ where: { userId: session.user.id } }));
      if (resolvedSocials.length > 0) {
        ops.push(prisma.socialLink.createMany({ data: resolvedSocials }));
      }
    }

    await prisma.$transaction(ops);
    return NextResponse.json({ success: true, message: "تم تحديث الترتيب بنجاح" });
  } catch (error) {
    console.error("Batch update links error:", error);
    return NextResponse.json({ success: false, error: "فشل تحديث الروابط" }, { status: 500 });
  }
}
