import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import {
  createVerifiedProductReview,
  listStorefrontProductReviews,
} from "@/features/products/server/product-reviews.service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;
  const productId = req.nextUrl.searchParams.get("productId") || undefined;

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) {
    return NextResponse.json({ success: false, error: "الحساب غير متاح" }, { status: 404 });
  }

  const summary = await listStorefrontProductReviews(creator.id, productId);
  return NextResponse.json({ success: true, ...summary });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;
  const body = await req.json().catch(() => ({}));

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) {
    return NextResponse.json({ success: false, error: "الحساب غير متاح" }, { status: 404 });
  }

  try {
    const review = await createVerifiedProductReview({
      productId: String(body.productId || ""),
      creatorId: creator.id,
      buyerEmail: String(body.buyerEmail || ""),
      buyerName: String(body.buyerName || ""),
      rating: Number(body.rating || 5),
      comment: String(body.comment || ""),
    });
    return NextResponse.json({ success: true, review });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "تعذر حفظ التقييم";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
