import { prisma } from "@/shared/db";
import { CurrencySpecInput, convertMoney, roundMoney } from "@/shared/lib/money";
import { PENDING_RESERVATION_WINDOW_MS } from "./atomic-commerce-guards.helper";
import { normalizeCouponCode } from "./creator-coupon-crud.helper";

export {
  normalizeCouponCode,
  listCreatorCoupons,
  createCreatorCoupon,
  deleteCreatorCoupon,
} from "./creator-coupon-crud.helper";

export interface CouponValidationResult {
  valid: boolean;
  couponId?: string;
  code?: string;
  discountAmount: number;
  finalAmount: number;
  error?: string;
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
        ? convertMoney({ amount: coupon.discountValue, fromCurrency: couponCurr, toCurrency: targetCurr, specs: params.specs })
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
