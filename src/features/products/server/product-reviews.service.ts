import { prisma } from "@/shared/db";
import { PAID_ORDER_STATUSES } from "@/shared/lib/revenue-aggregation";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Creates or updates a verified buyer review only if a paid order exists for that buyer & product. */
export async function createVerifiedProductReview(params: {
  productId: string;
  creatorId: string;
  buyerEmail: string;
  buyerName: string;
  rating: number;
  comment: string;
  orderId?: string;
  hasOwnershipProof?: boolean;
}) {
  const cleanEmail = params.buyerEmail.trim().toLowerCase();
  const cleanName = params.buyerName.trim().slice(0, 80) || "مشتري موثق";
  const cleanComment = params.comment.trim();
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));

  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || !cleanComment || cleanComment.length < 4 || cleanComment.length > 2000) {
    throw new Error("يرجى إدخال بريد إلكتروني صحيح وتعليق بين 4 و 2000 حرف");
  }

  const cleanOrderId = params.orderId?.trim();
  const paidOrder = await prisma.digitalOrder.findFirst({
    where: {
      ...(cleanOrderId ? { id: cleanOrderId } : {}),
      productId: params.productId,
      creatorId: params.creatorId,
      buyerEmail: cleanEmail,
      status: { in: [...PAID_ORDER_STATUSES] },
      ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
    },
    select: { id: true },
  });

  if (!paidOrder) {
    throw new Error("التقييم متاح فقط لمن أتم عملية شراء مدفوعة لهذا المنتج");
  }

  const reviewDelegate = prisma.productReview as unknown as {
    findUnique?: (args: unknown) => Promise<{ id: string } | null>;
  };
  if (!params.hasOwnershipProof && !cleanOrderId && typeof reviewDelegate.findUnique === "function") {
    const existing = await reviewDelegate.findUnique({
      where: {
        productId_buyerEmail: {
          productId: params.productId,
          buyerEmail: cleanEmail,
        },
      },
      select: { id: true },
    });
    if (existing) {
      throw new Error("لا يمكن تعديل تقييم سابق بدون إثبات ملكية الشراء أو رقم الطلب");
    }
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

/** Lists published reviews for a product or creator storefront alongside full rating summary. */
export async function listStorefrontProductReviews(creatorId: string, productId?: string) {
  const where = {
    creatorId,
    ...(productId ? { productId } : {}),
    isPublished: true,
  };

  const reviewClient = prisma.productReview as unknown as {
    findMany: typeof prisma.productReview.findMany;
    aggregate?: (args: unknown) => Promise<{ _count?: { _all?: number }; _avg?: { rating?: number | null } }>;
  };

  const [reviews, agg] = await Promise.all([
    reviewClient.findMany({
      where,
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
    }),
    typeof reviewClient.aggregate === "function"
      ? reviewClient.aggregate({ where, _count: { _all: true }, _avg: { rating: true } })
      : Promise.resolve(null),
  ]);

  const count = agg?._count?._all ?? reviews.length;
  const rawAvg = agg?._avg?.rating;
  const averageRating =
    typeof rawAvg === "number"
      ? Math.round(rawAvg * 10) / 10
      : reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : 0;

  return { reviews, count, averageRating };
}

/** Resolve active, non-suspended creator ID by storefront username. */
export async function findActiveCreatorIdByUsername(username: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!user || user.isSuspended) return null;
  return user.id;
}
