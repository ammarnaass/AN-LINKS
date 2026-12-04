import { prisma } from "@/shared/db";
import { PENDING_RESERVATION_WINDOW_MS } from "./atomic-commerce-guards.helper";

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

  let discountAmount = 0;
  if (coupon.discountType === "PERCENT") {
    const pct = Math.min(100, Math.max(0, coupon.discountValue));
    discountAmount = Math.round(((original * pct) / 100) * 100) / 100;
  } else {
    discountAmount = Math.min(original, Math.max(0, coupon.discountValue));
  }

  const finalAmount = Math.max(0, Math.round((original - discountAmount) * 100) / 100);
  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount: Math.round((original - finalAmount) * 100) / 100,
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
  productId?: string | null;
  maxUses?: number | null;
  expiresAt?: string | null;
}) {
  const code = normalizeCouponCode(params.code);
  if (code.length < 3 || code.length > 24) {
    throw new Error("طول كود الخصم يجب أن يكون بين 3 و24 حرفاً");
  }
  if (!Number.isFinite(params.discountValue) || params.discountValue <= 0) {
    throw new Error("قيمة الخصم يجب أن تكون أكبر من صفر");
  }
  if (params.discountType === "PERCENT" && params.discountValue > 100) {
    throw new Error("نسبة الخصم لا يمكن أن تتجاوز 100%");
  }
  if (params.discountType === "FIXED" && params.discountValue > 100000) {
    throw new Error("قيمة الخصم الثابت تتجاوز الحد الأقصى المسموح");
  }

  let parsedExpiresAt: Date | null = null;
  if (params.expiresAt) {
    parsedExpiresAt = new Date(params.expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) {
      throw new Error("تاريخ انتهاء الكوبون غير صالح");
    }
  }

  const cleanProductId = params.productId?.trim() || null;
  if (cleanProductId) {
    const ownedProduct = await prisma.digitalProduct.findFirst({
      where: { id: cleanProductId, creatorId: params.creatorId },
      select: { id: true },
    });
    if (!ownedProduct) {
      throw new Error("المنتج المرتبط غير موجود أو لا تملك صلاحيته");
    }
  }

  const existingCode = await prisma.creatorCoupon.findUnique({
    where: { creatorId_code: { creatorId: params.creatorId, code } },
    select: { id: true },
  });
  if (existingCode) {
    throw new Error("كود الخصم مستخدم مسبقاً، يرجى اختيار كود آخر");
  }

  return prisma.creatorCoupon.create({
    data: {
      creatorId: params.creatorId,
      productId: cleanProductId,
      code,
      discountType: params.discountType,
      discountValue: Number(params.discountValue.toFixed(2)),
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
  if (!existing) throw new Error("الكوبون غير موجود");
  return prisma.creatorCoupon.delete({ where: { id: couponId } });
}
