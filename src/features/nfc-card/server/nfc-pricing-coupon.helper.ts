import { prisma } from "@/shared/db";
import type { Locale } from "@/shared/i18n/types/i18n.types";

const COUPON_MESSAGES: Record<
  "invalid" | "notYet" | "expired" | "maxed" | "userMaxed" | "scope" | "fixedNotSupported",
  Record<Locale, string>
> = {
  invalid: { ar: "كود الخصم غير صالح أو غير مفعّل", en: "Invalid or inactive coupon code", fr: "Code promo invalide ou inactif" },
  notYet: { ar: "كود الخصم لم يبدأ سريانه بعد", en: "Coupon is not active yet", fr: "Ce code promo n'est pas encore actif" },
  expired: { ar: "انتهت صلاحية كود الخصم", en: "Coupon has expired", fr: "Ce code promo a expiré" },
  maxed: { ar: "تم استنفاد الحد الأقصى لاستخدام الكوبون", en: "Coupon usage limit reached", fr: "Limite d'utilisation du code atteinte" },
  userMaxed: { ar: "استهلكت الحد الأقصى المسموح لهذا الكوبون", en: "You already used this coupon", fr: "Vous avez déjà utilisé ce code" },
  scope: { ar: "هذا الكوبون مخصص للاشتراكات فقط", en: "Coupon applies only to subscription plans", fr: "Ce code s'applique uniquement aux abonnements" },
  fixedNotSupported: { ar: "الخصم المئوي فقط مدعوم لبطاقات NFC", en: "Only percentage coupons apply to NFC cards", fr: "Seules les remises en % sont acceptées" },
};

/** Validate and resolve percentage discount coupon applicability for NFC card orders. */
export async function resolveNfcCouponDiscountPercent(params: {
  couponCode?: string | null;
  userId?: string;
  locale?: Locale;
}): Promise<{ code: string | null; percent: number; error?: string }> {
  const loc: Locale = params.locale === "en" ? "en" : params.locale === "fr" ? "fr" : "ar";
  const normalized = typeof params.couponCode === "string" ? params.couponCode.trim().toUpperCase() : "";
  if (!normalized) return { code: null, percent: 0 };

  const coupon = await prisma.promotionCoupon.findUnique({ where: { code: normalized } });
  if (!coupon || !coupon.isActive) return { code: null, percent: 0, error: COUPON_MESSAGES.invalid[loc] };

  const now = Date.now();
  if (coupon.validFrom && coupon.validFrom.getTime() > now) return { code: null, percent: 0, error: COUPON_MESSAGES.notYet[loc] };
  if (coupon.validUntil && coupon.validUntil.getTime() < now) return { code: null, percent: 0, error: COUPON_MESSAGES.expired[loc] };

  const pendingHolds = await prisma.nfcCardOrder.count({
    where: { couponCode: normalized, status: "PENDING_PAYMENT" },
  });
  if (coupon.maxUses !== null && coupon.usedCount + pendingHolds >= coupon.maxUses) {
    return { code: null, percent: 0, error: COUPON_MESSAGES.maxed[loc] };
  }

  if (params.userId && coupon.maxUsesPerUser > 0) {
    const userUses = await prisma.nfcCardOrder.count({
      where: { userId: params.userId, couponCode: normalized, status: { notIn: ["CANCELLED", "REFUNDED"] } },
    });
    if (userUses >= coupon.maxUsesPerUser) return { code: null, percent: 0, error: COUPON_MESSAGES.userMaxed[loc] };
  }

  if (coupon.applicablePlanSlugs.length > 0 && !coupon.applicablePlanSlugs.includes("nfc")) {
    return { code: null, percent: 0, error: COUPON_MESSAGES.scope[loc] };
  }

  if (coupon.discountType === "PERCENTAGE" && coupon.discountValue > 0) {
    return { code: normalized, percent: Math.min(90, coupon.discountValue) };
  }
  return { code: null, percent: 0, error: COUPON_MESSAGES.fixedNotSupported[loc] };
}
