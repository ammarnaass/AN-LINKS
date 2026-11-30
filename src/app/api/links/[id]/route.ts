import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { UpdateLinkInput } from "@/features/links/types/links.types";
import { resolvePlatformIdFromInput } from "@/features/links/server/platform-lookup.helper";
import { sanitizeSafeNavigationUrl, sanitizeUrl } from "@/shared/utils/url-sanitizer";

const ALLOWED_BENTO_SPANS = new Set(["1x1", "2x1", "1x2", "2x2"]);

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const { id } = await params;
    const body: UpdateLinkInput = await request.json();

    const existing = await prisma.link.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "الرابط غير موجود أو لا تملك صلاحية تعديله" }, { status: 404 });
    }

    let cleanUrl: string | undefined;
    if (typeof body.url === "string") {
      const targetType = body.type || existing.type;
      if (targetType === "HEADER") {
        cleanUrl = body.url.trim();
      } else {
        const checked = sanitizeUrl(body.url);
        if (!checked.valid || !checked.normalizedUrl) {
          return NextResponse.json({ success: false, error: checked.error || "رابط غير صالح" }, { status: 400 });
        }
        cleanUrl = checked.normalizedUrl;
      }
    }

    let cleanThumb: string | null | undefined;
    if (typeof body.thumbnailUrl !== "undefined") {
      if (!body.thumbnailUrl) {
        cleanThumb = null;
      } else if (body.thumbnailUrl.startsWith("/")) {
        cleanThumb = body.thumbnailUrl;
      } else {
        const checked = sanitizeUrl(body.thumbnailUrl);
        if (!checked.valid || !checked.normalizedUrl) {
          return NextResponse.json({ success: false, error: "رابط الصورة المصغرة غير صالح" }, { status: 400 });
        }
        cleanThumb = checked.normalizedUrl;
      }
    }

    let cleanAbVariantUrl: string | null | undefined;
    if (typeof body.abVariantUrl !== "undefined") {
      if (!body.abVariantUrl || !body.abVariantUrl.trim()) {
        cleanAbVariantUrl = null;
      } else {
        const checkedVariant = sanitizeSafeNavigationUrl(body.abVariantUrl);
        if (!checkedVariant.valid || !checkedVariant.normalizedUrl) {
          return NextResponse.json({ success: false, error: checkedVariant.error || "رابط النسخة البديلة غير صالح" }, { status: 400 });
        }
        cleanAbVariantUrl = checkedVariant.normalizedUrl;
      }
    }

    const resolvedPlatformId =
      typeof body.platformId !== "undefined"
        ? await resolvePlatformIdFromInput(body.platformId)
        : undefined;

    const updated = await prisma.link.update({
      where: { id },
      data: {
        ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
        ...(cleanUrl !== undefined ? { url: cleanUrl } : {}),
        ...(typeof body.type === "string" ? { type: body.type } : {}),
        ...(typeof body.icon !== "undefined" ? { icon: body.icon } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(typeof body.isPinned === "boolean" ? { isPinned: body.isPinned } : {}),
        ...(typeof body.isArchived === "boolean" ? { isArchived: body.isArchived } : {}),
        ...(typeof body.platformId !== "undefined" ? { platformId: resolvedPlatformId } : {}),
        ...(typeof body.position === "number" ? { position: body.position } : {}),
        ...(typeof cleanThumb !== "undefined" ? { thumbnailUrl: cleanThumb } : {}),
        ...(typeof body.customBgColor !== "undefined" ? { customBgColor: body.customBgColor } : {}),
        ...(typeof body.customTextColor !== "undefined" ? { customTextColor: body.customTextColor } : {}),
        ...(typeof body.customBorderColor !== "undefined" ? { customBorderColor: body.customBorderColor } : {}),
        ...(typeof body.customShadow !== "undefined" ? { customShadow: body.customShadow || null } : {}),
        ...(typeof body.bentoSpan === "string" && ALLOWED_BENTO_SPANS.has(body.bentoSpan)
          ? { bentoSpan: body.bentoSpan }
          : {}),
        ...(typeof body.scheduledStart !== "undefined"
          ? { scheduledStart: body.scheduledStart ? new Date(body.scheduledStart) : null }
          : {}),
        ...(typeof body.scheduledEnd !== "undefined"
          ? { scheduledEnd: body.scheduledEnd ? new Date(body.scheduledEnd) : null }
          : {}),
        ...(typeof body.pinCode !== "undefined"
          ? { pinCode: body.pinCode ? body.pinCode.trim() : null }
          : {}),
        ...(typeof body.isSensitive === "boolean" ? { isSensitive: body.isSensitive } : {}),
        ...(typeof body.abTestEnabled === "boolean" ? { abTestEnabled: body.abTestEnabled } : {}),
        ...(typeof body.abVariantTitle !== "undefined"
          ? { abVariantTitle: body.abVariantTitle ? body.abVariantTitle.trim() : null }
          : {}),
        ...(typeof cleanAbVariantUrl !== "undefined" ? { abVariantUrl: cleanAbVariantUrl } : {}),
      },
    });

    return NextResponse.json({ success: true, link: updated });
  } catch (error) {
    console.error("Patch link error:", error);
    return NextResponse.json({ success: false, error: "فشل تعديل الرابط" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.link.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "الرابط غير موجود أو لا تملك صلاحية حذفه" }, { status: 404 });
    }

    await prisma.link.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "تم حذف الرابط بنجاح", id });
  } catch (error) {
    console.error("Delete link error:", error);
    return NextResponse.json({ success: false, error: "فشل حذف الرابط" }, { status: 500 });
  }
}

