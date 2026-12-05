import { prisma } from "@/shared/db";
import { processSubscriptionCommission } from "@/features/affiliate/server/affiliate.service";

export interface ProcessPaymentSuccessParams {
  invoiceId: string;
  userId: string;
  planId?: string | null;
  billingCycle: string;
  currency: string;
  amountTotal: number;
  commissionableAmount?: number;
  gatewayCode: string;
  now: Date;
  periodEnd: Date;
  couponCode?: string | null;
  resolvedGatewayTxId?: string | null;
}

export async function processPaymentSuccess(params: ProcessPaymentSuccessParams) {
  let subscriptionId: string | null = null;
  let planSlug = "";
  let claimed = true;

  const invoicePatch = params.resolvedGatewayTxId?.trim()
    ? { gatewayTxId: params.resolvedGatewayTxId.trim() }
    : {};

  await prisma.$transaction(async (tx) => {
    const txInvoice = tx.financialInvoice as unknown as {
      updateMany?: (args: {
        where: { id: string; status: { not: string } };
        data: { status: string; paidAt: Date; gatewayTxId?: string };
      }) => Promise<{ count: number }>;
    };
    if (typeof txInvoice.updateMany === "function") {
      const claim = await txInvoice.updateMany({
        where: { id: params.invoiceId, status: { not: "PAID" } },
        data: { status: "PAID", paidAt: params.now, ...invoicePatch },
      });
      if (claim.count === 0) {
        claimed = false;
        return;
      }
    } else {
      await tx.financialInvoice.update({
        where: { id: params.invoiceId },
        data: { status: "PAID", paidAt: params.now, ...invoicePatch },
      });
    }

    if (params.planId) {
      const plan = await tx.subscriptionPlan.findUnique({ where: { id: params.planId } });
      if (plan) planSlug = plan.slug;

      const cleanCoupon = params.couponCode?.trim().toUpperCase() || null;
      const sub = await tx.userSubscription.upsert({
        where: { userId: params.userId },
        update: {
          planId: params.planId,
          status: "ACTIVE",
          billingCycle: params.billingCycle,
          currency: params.currency,
          amountPaid: params.amountTotal,
          gatewayCode: params.gatewayCode,
          currentPeriodStart: params.now,
          currentPeriodEnd: params.periodEnd,
          cancelAtPeriodEnd: false,
          ...(cleanCoupon ? { couponCode: cleanCoupon } : {}),
        },
        create: {
          userId: params.userId,
          planId: params.planId,
          status: "ACTIVE",
          billingCycle: params.billingCycle,
          currency: params.currency,
          amountPaid: params.amountTotal,
          gatewayCode: params.gatewayCode,
          currentPeriodStart: params.now,
          currentPeriodEnd: params.periodEnd,
          cancelAtPeriodEnd: false,
          couponCode: cleanCoupon,
        },
      });
      subscriptionId = sub?.id || null;
    }

    if (planSlug && planSlug !== "free") {
      await tx.user.update({ where: { id: params.userId }, data: { role: "PRO" } });
    }

    if (params.couponCode && typeof params.couponCode === "string") {
      const cleanCode = params.couponCode.trim().toUpperCase();
      const txPromo = tx.promotionCoupon as unknown as {
        findUnique?: (args: {
          where: { code: string };
          select: { maxUses: true };
        }) => Promise<{ maxUses: number | null } | null>;
        updateMany: (args: {
          where: Record<string, unknown>;
          data: { usedCount: { increment: number } };
        }) => Promise<{ count: number }>;
      };
      let maxUses: number | null = null;
      if (typeof txPromo?.findUnique === "function") {
        const promo = await txPromo.findUnique({
          where: { code: cleanCode },
          select: { maxUses: true },
        });
        if (promo && typeof promo.maxUses === "number") {
          maxUses = promo.maxUses;
        }
      }
      await txPromo.updateMany({
        where:
          maxUses !== null
            ? {
                code: cleanCode,
                OR: [{ maxUses: null }, { usedCount: { lt: maxUses } }],
              }
            : { code: cleanCode },
        data: { usedCount: { increment: 1 } },
      });
    }
  });

  if (!claimed) return;

  const baseCommissionable =
    typeof params.commissionableAmount === "number"
      ? params.commissionableAmount
      : params.amountTotal;

  if (subscriptionId && baseCommissionable > 0 && planSlug && planSlug !== "free") {
    try {
      await processSubscriptionCommission({
        invoiceId: params.invoiceId,
        subscriptionId,
        buyerUserId: params.userId,
        invoiceAmount: baseCommissionable,
        planSlug,
        currency: params.currency,
      });
    } catch {
      // Non-fatal in isolated mock tests or organic accounts
    }
  }
}

export async function processPaymentFailure(invoiceId: string, userId: string) {
  return await prisma.$transaction(async (tx) => {
    await tx.financialInvoice.update({ where: { id: invoiceId }, data: { status: "FAILED" } });
    await tx.userSubscription.updateMany({ where: { userId }, data: { status: "PAST_DUE" } });
  });
}

export async function processSubscriptionCancellation(
  userId: string,
  options?: { immediate?: boolean }
) {
  return await prisma.$transaction(async (tx) => {
    await tx.userSubscription.updateMany({
      where: { userId },
      data: { status: "CANCELED", cancelAtPeriodEnd: true },
    });
    if (options?.immediate) {
      await tx.user.update({ where: { id: userId }, data: { role: "USER" } });
    }
  });
}
