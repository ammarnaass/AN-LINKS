import { prisma } from "@/shared/db";
import { CurrencySpecInput, convertMoney, roundMoney } from "@/shared/lib/money";
import { PENDING_RESERVATION_WINDOW_MS } from "./atomic-commerce-guards.helper";
import { creatorCouponError } from "./creator-coupon-errors";

export interface CouponValidationResult {
  valid: boolean;
  couponId?: string;
  code?: string;
  discountAmount: number;
  finalAmount: number;
  error?: string;
}

/** Normalizes a creator coupon code to uppercase trimmed ASCII. */
export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/** Validates a creator store coupon against product scope, expiry, and usage caps. */
export async function validateCreatorCoupon(params: {
  creatorId: string;
  productId: string;
  code: string;
  originalAmount: number;
  targetCurrency?: string;
  specs?: CurrencySpecInput;
}): Promise<CouponValidationResult> {
  const cleanCode = normalizeCouponCode(params.code);
  const original = Math.max(0, Number(params.originalAmount) || 0);

  if (!cleanCode) {
    return { valid: false, discountAmount: 0, finalAmount: original, error: "أدخل كود الخصم" };
  }

  const coupon = await prisma.creatorCoupon.findUnique({
    where: { creatorId_code: { creatorId: params.creatorId, code: cleanCode } },
  });

  if (!coupon || !coupon.isActive) {
    return { valid: false, discountAmount: 0, finalAmount: original, error: "كود الخصم غير صالح أو متوقف" };
  }
  if (coupon.productId && coupon.productId !== params.productId) {
    return { valid: false, discountAmount: 0, finalAmount: original, error: "هذا الكود غير مخصص لهذا المنتج" };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return { valid: false, discountAmount: 0, finalAmount: original, error: "انتهت صلاحية كود الخصم" };
  }
  if (typeof coupon.maxUses === "number") {
    const activePending =
      typeof prisma.digitalOrder?.count === "function"
        ? Number(
            await prisma.digitalOrder.count({
              where: {
                creatorId: params.creatorId,
                couponCode: cleanCode,
                status: "PENDING",
                createdAt: { gte: new Date(Date.now() - PENDING_RESERVATION_WINDOW_MS) },
              },
            })
          ) || 0
        : 0;
    if (coupon.usedCount + activePending >= coupon.maxUses) {
      return { valid: false, discountAmount: 0, finalAmount: original, error: "تم استنفاد الحد الأقصى لاستخدام هذا الكود" };
    }
  }

  const targetCurr = (params.targetCurrency || "SAR").toUpperCase();
  let discountAmount = 0;
  if (coupon.discountType === "PERCENT") {
    const pct = Math.min(100, Math.max(0, coupon.discountValue));
    discountAmount = roundMoney((original * pct) / 100, targetCurr);
  } else {
    const couponCurr = ((coupon as { currency?: string | null }).currency || targetCurr).toUpperCase();
    const normalizedFixed =
      couponCurr !== targetCurr
        ? convertMoney({
            amount: coupon.discountValue,
            fromCurrency: couponCurr,
            toCurrency: targetCurr,
            specs: params.specs,
          })
        : coupon.discountValue;
    discountAmount = roundMoney(Math.min(original, Math.max(0, normalizedFixed)), targetCurr);
  }

  const finalAmount = Math.max(0, roundMoney(original - discountAmount, targetCurr));
  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount: roundMoney(original - finalAmount, targetCurr),
    finalAmount,
  };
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
  if (code.length < 3 || code.length > 24) {
    throw creatorCouponError("CODE_LENGTH");
  }
  if (!Number.isFinite(params.discountValue) || params.discountValue <= 0) {
    throw creatorCouponError("DISCOUNT_POSITIVE");
  }
  if (params.discountType === "PERCENT" && params.discountValue > 100) {
    throw creatorCouponError("PERCENT_MAX");
  }
  if (params.discountType === "FIXED" && params.discountValue > 100000) {
    throw creatorCouponError("FIXED_MAX");
  }

  let parsedExpiresAt: Date | null = null;
  if (params.expiresAt) {
    parsedExpiresAt = new Date(params.expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) {
      throw creatorCouponError("INVALID_EXPIRY");
    }
  }

  let productCurrency: string | null = null;
  const cleanProductId = params.productId?.trim() || null;
  if (cleanProductId) {
    const ownedProduct = await prisma.digitalProduct.findFirst({
      where: { id: cleanProductId, creatorId: params.creatorId },
      select: { id: true, currency: true },
    });
    if (!ownedProduct) {
      throw creatorCouponError("PRODUCT_FORBIDDEN");
    }
    productCurrency = ownedProduct.currency;
  }

  const existingCode = await prisma.creatorCoupon.findUnique({
    where: { creatorId_code: { creatorId: params.creatorId, code } },
    select: { id: true },
  });
  if (existingCode) {
    throw creatorCouponError("CODE_EXISTS");
  }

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
  const existing = await prisma.creatorCoupon.findFirst({
    where: { id: couponId, creatorId },
  });
  if (!existing) throw creatorCouponError("NOT_FOUND");
  return prisma.creatorCoupon.delete({ where: { id: couponId } });
}
