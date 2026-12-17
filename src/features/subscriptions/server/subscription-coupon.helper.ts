import { prisma } from "@/shared/db";
import { CurrencySpecInput, convertMoney, roundMoney } from "@/shared/lib/money";

export interface CouponEligibilityInput {
  coupon: {
    code: string;
    isActive: boolean;
    discountType: string;
    discountValue: number;
    maxUses?: number | null;
    usedCount?: number | null;
    maxUsesPerUser?: number | null;
    validFrom?: Date | string | null;
    validUntil?: Date | string | null;
    applicablePlanSlugs?: string[] | null;
  } | null;
  userId?: string | null;
  planSlug?: string | null;
  now: Date;
}

/** Validates coupon active window, plan eligibility, global holds, and per-user holds. */
export async function checkCouponEligibility(
  opts: CouponEligibilityInput
): Promise<{ valid: true } | { valid: false; error: string }> {
  const { coupon, userId, planSlug, now } = opts;
  if (!coupon) return { valid: false, error: "الكوبون غير موجود أو غير صالح" };
  if (!coupon.isActive) return { valid: false, error: "هذا الكوبون غير فعال حالياً" };
  if (coupon.validFrom && new Date(coupon.validFrom) > now) {
    return { valid: false, error: "هذا الكوبون لم يبدأ العمل به بعد" };
  }
  if (coupon.validUntil && new Date(coupon.validUntil) < now) {
    return { valid: false, error: "انتهت فترة صلاحية هذا الكوبون" };
  }

  const fiClient = prisma.financialInvoice as unknown as { count?: (args: unknown) => Promise<number> };
  const pendingCutoff = new Date(now.getTime() - 15 * 60 * 1000);
  const usedCount = Number(coupon.usedCount ?? 0);

  if (userId) {
    const userUses =
      typeof fiClient?.count === "function"
        ? Number(
            await fiClient.count({
              where: {
                userId,
                couponCode: coupon.code,
                OR: [{ status: "PAID" }, { status: "PENDING", createdAt: { gte: pendingCutoff } }],
              },
            })
          ) || 0
        : typeof prisma.userSubscription?.count === "function"
          ? Number(await prisma.userSubscription.count({ where: { userId, couponCode: coupon.code } })) || 0
          : 0;
    if (userUses >= (coupon.maxUsesPerUser || 1)) {
      return { valid: false, error: "تم بلوغ الحد الأقصى لاستخدام هذا الكوبون لحسابك" };
    }
  }

  if (coupon.maxUses !== null && coupon.maxUses !== undefined) {
    const pendingGlobalUses =
      typeof fiClient?.count === "function"
        ? Number(
            await fiClient.count({
              where: { couponCode: coupon.code, status: "PENDING", createdAt: { gte: pendingCutoff } },
            })
          ) || 0
        : 0;
    if (usedCount + pendingGlobalUses >= coupon.maxUses) {
      return { valid: false, error: "تم استنفاد الحد الأقصى لاستخدام هذا الكوبون" };
    }
  }

  if (planSlug) {
    const allowedPlans = coupon.applicablePlanSlugs;
    const isPlanAllowed =
      !allowedPlans ||
      allowedPlans.length === 0 ||
      allowedPlans.some((s) => s.trim().toLowerCase() === planSlug.trim().toLowerCase());
    if (!isPlanAllowed) {
      return { valid: false, error: "هذا الكوبون غير متاح للباقة المحددة" };
    }
  }

  return { valid: true };
}

/** Validates a promotion coupon for the user/plan and computes the currency-normalized discount amount. */
export async function resolveSubscriptionCouponDiscount(opts: {
  couponCode?: string | null;
  userId: string;
  planSlug: string;
  amountSubtotal: number;
  currency?: string;
  baseCurrency?: string;
  specs?: CurrencySpecInput;
  now: Date;
}): Promise<{ discountAmount: number; validCouponCode?: string; error?: string }> {
  if (!opts.couponCode || typeof opts.couponCode !== "string" || !opts.couponCode.trim()) {
    return { discountAmount: 0 };
  }

  const fallbackCurr = opts.baseCurrency || "USD";
  const targetCurr = (opts.currency || fallbackCurr).toUpperCase();
  const code = opts.couponCode.trim().toUpperCase();
  const coupon = await prisma.promotionCoupon.findUnique({ where: { code } });
  const check = await checkCouponEligibility({
    coupon,
    userId: opts.userId,
    planSlug: opts.planSlug,
    now: opts.now,
  });

  if (!check.valid || !coupon) {
    return { discountAmount: 0, error: check.valid ? "الكوبون غير صالح" : check.error };
  }

  let rawDiscount: number;
  if (coupon.discountType === "PERCENTAGE") {
    rawDiscount = (opts.amountSubtotal * coupon.discountValue) / 100;
  } else {
    const couponCurr = ((coupon as { currency?: string | null }).currency || fallbackCurr).toUpperCase();
    const convertedValue =
      couponCurr !== targetCurr
        ? convertMoney({
            amount: coupon.discountValue,
            fromCurrency: couponCurr,
            toCurrency: targetCurr,
            specs: opts.specs,
          })
        : coupon.discountValue;
    rawDiscount = Math.min(convertedValue, opts.amountSubtotal);
  }
  return {
    discountAmount: roundMoney(rawDiscount, targetCurr),
    validCouponCode: code,
  };
}
