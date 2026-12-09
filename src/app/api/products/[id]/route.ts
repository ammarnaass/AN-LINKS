import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { sanitizeUrl } from "@/shared/utils";
import { extractProductMarketingData, validateOwnedProductReferences } from "@/features/products/server/product-marketing.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.digitalProduct.findFirst({
      where: { id, creatorId: session.user.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: t.productNotFound }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    if (typeof body.price !== "undefined") {
      const numericPrice = Number(body.price);
      const allowsFree = existing.productType === "LEAD_MAGNET" || existing.productType === "COURSE" || existing.productType === "BUNDLE";
      if (!Number.isFinite(numericPrice) || (!allowsFree && numericPrice <= 0) || numericPrice < 0 || numericPrice > 100000) {
        return NextResponse.json({ success: false, error: t.priceGreaterZero }, { status: 400 });
      }
    }

    let nextFileUrl: string | null | undefined;
    if (typeof body.fileUrl !== "undefined") {
      if (!body.fileUrl || !String(body.fileUrl).trim()) {
        nextFileUrl = null;
      } else {
        const checked = sanitizeUrl(String(body.fileUrl));
        if (!checked.valid || !checked.normalizedUrl) {
          return NextResponse.json({ success: false, error: checked.error || t.invalidFileUrl }, { status: 400 });
        }
        nextFileUrl = checked.normalizedUrl;
      }
    }

    const marketingFields = extractProductMarketingData(body, true);

    if (marketingFields.orderBumpProductId && marketingFields.orderBumpProductId === id) {
      return NextResponse.json({ success: false, error: t.selfBumpForbidden }, { status: 400 });
    }

    const ownershipCheck = await validateOwnedProductReferences(
      prisma,
      session.user.id,
      [],
      marketingFields.orderBumpProductId,
      existing.currency
    );
    if (!ownershipCheck.valid) {
      return NextResponse.json({ success: false, error: ownershipCheck.error }, { status: 403 });
    }

    const product = await prisma.digitalProduct.update({
      where: { id },
      data: {
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(typeof body.title === "string" && body.title.trim() ? { title: body.title.trim() } : {}),
        ...(typeof body.description === "string" ? { description: body.description.trim() || null } : {}),
        ...(typeof body.price !== "undefined" && existing.productType !== "LEAD_MAGNET"
          ? { price: Number(Number(body.price).toFixed(2)) }
          : {}),
        ...(nextFileUrl !== undefined ? { fileUrl: nextFileUrl } : {}),
        ...marketingFields,
      },
    });

    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ success: false, error: t.productUpdateErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.digitalProduct.findFirst({
      where: { id, creatorId: session.user.id },
      include: {
        _count: {
          select: {
            orders: true,
            enrollments: true,
            certificates: true,
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: t.productNotFound }, { status: 404 });
    }

    const hasProtectedRecords =
      existing._count.orders > 0 ||
      existing._count.enrollments > 0 ||
      existing._count.certificates > 0;

    if (hasProtectedRecords) {
      await prisma.digitalProduct.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        success: true,
        id,
        archived: true,
        message: t.productArchivedMsg,
      });
    }

    await prisma.digitalProduct.delete({ where: { id } });
    return NextResponse.json({ success: true, id, deleted: true });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json({ success: false, error: t.productDeleteErr }, { status: 500 });
  }
}
