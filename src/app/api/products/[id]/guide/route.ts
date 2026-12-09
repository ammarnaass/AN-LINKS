import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { renderBlueprintHtmlGuide } from "@/features/ai/server/pdf-synthesizer";
import type { ProductBlueprintDTO } from "@/features/ai/types/ai-product-copilot.types";
import { verifySignedDownloadToken } from "@/features/products/server/digital-vault.service";
import { PAID_ORDER_STATUSES } from "@/features/orders/server/revenue-aggregation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));
  const limited = await enforceRateLimitAsync(req, "product_guide_get", {
    maxAttempts: 40,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const { id } = await params;
  const product = await prisma.digitalProduct.findUnique({
    where: { id },
    select: { id: true, creatorId: true, title: true, isActive: true, aiBlueprint: true },
  });

  if (!product || !product.aiBlueprint) {
    return NextResponse.json({ success: false, error: t.guideUnavailable }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  const isCreatorOrAdmin =
    Boolean(session?.user?.id) &&
    (session?.user?.id === product.creatorId || session?.user?.role === "ADMIN");

  if (!isCreatorOrAdmin) {
    if (!product.isActive) {
      return NextResponse.json({ success: false, error: t.forbidden }, { status: 403 });
    }

    const token = req.nextUrl.searchParams.get("token");
    const check = verifySignedDownloadToken(token, id);
    if (!check.valid || !check.buyerEmail) {
      return NextResponse.json(
        { success: false, error: t.guideAuthReq },
        { status: 403 }
      );
    }

    const paidOrder = await prisma.digitalOrder.findFirst({
      where: {
        buyerEmail: check.buyerEmail.toLowerCase().trim(),
        status: { in: [...PAID_ORDER_STATUSES] },
        ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
        OR: [
          { productId: id },
          { product: { productType: "BUNDLE", bundleProductIds: { has: id } } },
        ],
      },
      select: { id: true },
    });

    if (!paidOrder) {
      return NextResponse.json(
        { success: false, error: t.guideNoPaidOrder },
        { status: 403 }
      );
    }
  }

  const creator = product.creatorId
    ? await prisma.user.findUnique({ where: { id: product.creatorId }, select: { username: true } })
    : null;

  const html = renderBlueprintHtmlGuide(
    product.aiBlueprint as unknown as ProductBlueprintDTO,
    creator?.username || "creator"
  );

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "sandbox allow-scripts allow-modals; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
    },
  });
}
