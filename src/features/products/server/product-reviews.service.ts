import { prisma } from "@/shared/db";

const PAID_ORDER_STATUSES = ["PAID", "DELIVERED", "COMPLETED"];

/** Creates or updates a verified buyer review only if a paid order exists for that buyer & product. */
export async function createVerifiedProductReview(params: {
  productId: string;
  creatorId: string;
  buyerEmail: string;
  buyerName: string;
  rating: number;
  comment: string;
}) {
  const cleanEmail = params.buyerEmail.trim().toLowerCase();
  const cleanName = params.buyerName.trim() || "مشتري موثق";
  const cleanComment = params.comment.trim();
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));

  if (!cleanEmail || !cleanComment || cleanComment.length < 4) {
    throw new Error("يرجى إدخال البريد الإلكتروني وتعليق التقييم (4 أحرف على الأقل)");
  }

  const paidOrder = await prisma.digitalOrder.findFirst({
    where: {
      productId: params.productId,
      creatorId: params.creatorId,
      buyerEmail: cleanEmail,
      status: { in: PAID_ORDER_STATUSES },
    },
    select: { id: true },
  });

  if (!paidOrder) {
    throw new Error("التقييم متاح فقط لمن أتم عملية شراء مدفوعة لهذا المنتج");
  }

  return prisma.productReview.upsert({
    where: {
      productId_buyerEmail: {
        productId: params.productId,
        buyerEmail: cleanEmail,
      },
    },
    create: {
      productId: params.productId,
      creatorId: params.creatorId,
      orderId: paidOrder.id,
      buyerEmail: cleanEmail,
      buyerName: cleanName,
      rating: safeRating,
      comment: cleanComment,
      isVerified: true,
      isPublished: true,
    },
    update: {
      buyerName: cleanName,
      rating: safeRating,
      comment: cleanComment,
      orderId: paidOrder.id,
    },
  });
}

/** Lists published reviews for a product or creator storefront alongside rating summary. */
export async function listStorefrontProductReviews(creatorId: string, productId?: string) {
  const reviews = await prisma.productReview.findMany({
    where: {
      creatorId,
      ...(productId ? { productId } : {}),
      isPublished: true,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      productId: true,
      buyerName: true,
      rating: true,
      comment: true,
      isVerified: true,
      createdAt: true,
    },
  });

  const count = reviews.length;
  const averageRating =
    count > 0 ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10 : 0;

  return { reviews, count, averageRating };
}
