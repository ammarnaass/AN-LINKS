import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { verifyBuyerLibraryToken } from "@/features/orders/server/buyer-library.service";
import {
  createVerifiedProductReview,
  listStorefrontProductReviews,
} from "@/features/products/server/product-reviews.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;
  const productId = req.nextUrl.searchParams.get("productId") || undefined;
  const t = getPublicApiCopy(resolveApiLocale(req));

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) {
    return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
  }

  const summary = await listStorefrontProductReviews(creator.id, productId);
  return NextResponse.json({ success: true, ...summary });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const limited = await enforceRateLimitAsync(req, "storefront_review_post", {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const { username } = await params;
  const body = await req.json().catch(() => ({}));
  const t = getPublicApiCopy(resolveApiLocale(req));

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) {
    return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
  }

  const buyerEmail = String(body.buyerEmail || "").trim().toLowerCase();
  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  const proofToken = typeof body.proofToken === "string" ? body.proofToken.trim() : "";

  const tokenCheck = proofToken ? verifyBuyerLibraryToken(proofToken) : { valid: false };
  const session = await getServerSession(authOptions);
  const sessionMatches = Boolean(
    session?.user?.email && session.user.email.trim().toLowerCase() === buyerEmail
  );
  const hasOwnershipProof =
    (tokenCheck.valid && tokenCheck.email?.toLowerCase() === buyerEmail) || sessionMatches;

  if (!hasOwnershipProof && !orderId) {
    return NextResponse.json(
      {
        success: false,
        error: t.reviewOwnershipErr,
      },
      { status: 403 }
    );
  }

  try {
    const review = await createVerifiedProductReview({
      productId: String(body.productId || ""),
      creatorId: creator.id,
      buyerEmail,
      buyerName: String(body.buyerName || ""),
      rating: Number(body.rating || 5),
      comment: String(body.comment || ""),
      orderId: orderId || undefined,
      hasOwnershipProof,
    });
    return NextResponse.json({ success: true, review });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.reviewSaveErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
