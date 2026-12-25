import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { creatorCouponError } from "./creator-coupon-errors";

/** Normalizes a creator coupon code to uppercase trimmed ASCII. */
export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export async function listCreatorCoupons(creatorId: string) {
  return prisma.creatorCoupon.findMany({
    where: { creatorId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCreatorCoupon(params: {
  creatorId: string;
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  currency?: string | null;
  productId?: string | null;
  maxUses?: number | null;
  expiresAt?: string | null;
}) {
  const code = normalizeCouponCode(params.code);
  if (code.length < 3 || code.length > 24) throw creatorCouponError("CODE_LENGTH");
  if (!Number.isFinite(params.discountValue) || params.discountValue <= 0) throw creatorCouponError("DISCOUNT_POSITIVE");
  if (params.discountType === "PERCENT" && params.discountValue > 100) throw creatorCouponError("PERCENT_MAX");
  if (params.discountType === "FIXED" && params.discountValue > 100000) throw creatorCouponError("FIXED_MAX");

  let parsedExpiresAt: Date | null = null;
  if (params.expiresAt) {
    parsedExpiresAt = new Date(params.expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) throw creatorCouponError("INVALID_EXPIRY");
  }

  let productCurrency: string | null = null;
  const cleanProductId = params.productId?.trim() || null;
  if (cleanProductId) {
    const ownedProduct = await prisma.digitalProduct.findFirst({
      where: { id: cleanProductId, creatorId: params.creatorId },
      select: { id: true, currency: true },
    });
    if (!ownedProduct) throw creatorCouponError("PRODUCT_FORBIDDEN");
    productCurrency = ownedProduct.currency;
  }

  const existingCode = await prisma.creatorCoupon.findUnique({
    where: { creatorId_code: { creatorId: params.creatorId, code } },
    select: { id: true },
  });
  if (existingCode) throw creatorCouponError("CODE_EXISTS");

  const couponCurrency =
    params.discountType === "FIXED"
      ? (params.currency?.trim().toUpperCase() || productCurrency || "SAR")
      : null;

  return prisma.creatorCoupon.create({
    data: {
      creatorId: params.creatorId,
      productId: cleanProductId,
      code,
      discountType: params.discountType,
      discountValue: roundMoney(params.discountValue, couponCurrency || "SAR"),
      currency: couponCurrency,
      maxUses:
        params.maxUses && Number.isFinite(params.maxUses) && params.maxUses > 0
          ? Math.floor(params.maxUses)
          : null,
      expiresAt: parsedExpiresAt,
    },
  });
}

export async function deleteCreatorCoupon(creatorId: string, couponId: string) {
  const existing = await prisma.creatorCoupon.findFirst({ where: { id: couponId, creatorId } });
  if (!existing) throw creatorCouponError("NOT_FOUND");
  return prisma.creatorCoupon.delete({ where: { id: couponId } });
}
