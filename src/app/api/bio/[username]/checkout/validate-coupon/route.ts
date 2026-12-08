import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveEffectiveProductPrice } from "@/features/scarcity/server/geo-pricing.service";
import { validateCreatorCoupon } from "@/features/products/server/creator-coupon.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "checkout_validate_coupon", {
    maxAttempts: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  const { username } = await params;
  const body = await req.json().catch(() => ({}));
  const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) {
    return NextResponse.json({ success: false, error: t.storeUnavailable }, { status: 404 });
  }

  const product = await prisma.digitalProduct.findFirst({
    where: { id: productId, creatorId: creator.id, isActive: true },
  });
  if (!product) {
    return NextResponse.json({ success: false, error: t.productMissing }, { status: 404 });
  }

  const effectivePrice = resolveEffectiveProductPrice(product);
  const result = await validateCreatorCoupon({
    creatorId: creator.id,
    productId: product.id,
    code,
    originalAmount: effectivePrice,
  });

  if (!result.valid) {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 });
  }

  return NextResponse.json({ success: true, ...result });
}
