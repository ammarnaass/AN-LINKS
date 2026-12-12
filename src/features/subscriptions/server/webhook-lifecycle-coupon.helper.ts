import type { Prisma } from "@prisma/client";

/** Evaluates per-user coupon redemption limits atomically inside subscription payment tx. */
export async function resolveSubscriptionCouponInTx(params: {
  tx: Prisma.TransactionClient;
  userId: string;
  invoiceId: string;
  gatewayCode: string;
  cleanCoupon: string | null;
  allowLateCouponOveruse?: boolean;
}) {
  const { tx, userId, invoiceId, gatewayCode, cleanCoupon, allowLateCouponOveruse } = params;
  let couponMaxUses: number | null = null;
  let skipCouponIncrement = false;

  if (!cleanCoupon) {
    return { couponMaxUses, skipCouponIncrement };
  }

  const promo =
    typeof tx.promotionCoupon?.findUnique === "function"
      ? await tx.promotionCoupon.findUnique({
          where: { code: cleanCoupon },
          select: { maxUses: true, maxUsesPerUser: true },
        })
      : null;
  if (promo && typeof promo.maxUses === "number") couponMaxUses = promo.maxUses;
  const maxPerUser =
    promo && typeof promo.maxUsesPerUser === "number" && promo.maxUsesPerUser > 0 ? promo.maxUsesPerUser : null;

  if (maxPerUser !== null && typeof tx.financialInvoice?.count === "function") {
    const priorUserPaidCount =
      Number(
        await tx.financialInvoice.count({
          where: { userId, couponCode: cleanCoupon, status: "PAID", id: { not: invoiceId } },
        })
      ) || 0;
    if (priorUserPaidCount >= maxPerUser) {
      const existingInv =
        typeof tx.financialInvoice?.findUnique === "function"
          ? await tx.financialInvoice.findUnique({ where: { id: invoiceId }, select: { status: true } })
          : null;
      if (!allowLateCouponOveruse && existingInv?.status !== "PAID") {
        throw new Error("COUPON_MAX_USES_PER_USER_EXCEEDED");
      }
      skipCouponIncrement = true;
      if (typeof tx.financialAuditLog?.create === "function") {
        await tx.financialAuditLog.create({
          data: {
            adminId: userId,
            action: "SUBSCRIPTION_COUPON_LATE_OVERUSE",
            entity: "FinancialInvoice",
            entityId: invoiceId,
            details: { couponCode: cleanCoupon, priorUserPaidCount, maxUsesPerUser: maxPerUser, gatewayCode },
          },
        });
      }
    }
  }

  return { couponMaxUses, skipCouponIncrement };
}
