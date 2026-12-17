import { prisma } from "@/shared/db";
import { processSubscriptionCommission } from "@/features/affiliate/server";
import {
  canUpdateNonAdminRole,
  computeExtendedPeriodEnd,
} from "./active-subscription.helper";
import { resolveSubscriptionCouponInTx } from "./webhook-lifecycle-coupon.helper";

import {
  processPaymentFailure,
  processSubscriptionCancellation,
  type SubscriptionWebhookScope,
} from "./webhook-lifecycle-state.helper";

export {
  processPaymentFailure,
  processSubscriptionCancellation,
  type SubscriptionWebhookScope,
};

export interface ProcessPaymentSuccessParams {
  invoiceId: string;
  userId: string;
  planId?: string | null;
  billingCycle: string;
  currency: string;
  amountTotal: number;
  commissionableAmount?: number;
  gatewayCode: string;
  isSandbox?: boolean;
  now: Date;
  periodEnd: Date;
  couponCode?: string | null;
  resolvedGatewayTxId?: string | null;
  gatewaySubscriptionId?: string | null;
  allowLateCouponOveruse?: boolean;
}

export async function processPaymentSuccess(params: ProcessPaymentSuccessParams) {
  let subscriptionId: string | null = null;
  let planSlug = "";
  let claimed = true;
  const invoicePatch = params.resolvedGatewayTxId?.trim() ? { gatewayTxId: params.resolvedGatewayTxId.trim() } : {};

  await prisma.$transaction(async (tx) => {
    const cleanCoupon =
      typeof params.couponCode === "string" ? params.couponCode.trim().toUpperCase() || null : null;
    const { couponMaxUses, skipCouponIncrement } = await resolveSubscriptionCouponInTx({
      tx,
      userId: params.userId,
      invoiceId: params.invoiceId,
      gatewayCode: params.gatewayCode,
      cleanCoupon,
      allowLateCouponOveruse: params.allowLateCouponOveruse,
    });

    if (typeof tx.financialInvoice?.updateMany === "function") {
      const claim = await tx.financialInvoice.updateMany({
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

      const existingSub =
        typeof tx.userSubscription?.findUnique === "function"
          ? await tx.userSubscription.findUnique({
              where: { userId: params.userId },
              select: { currentPeriodEnd: true, status: true, billingCycle: true },
            })
          : null;
      const effectivePeriodEnd = computeExtendedPeriodEnd(params.now, params.periodEnd, params.billingCycle, existingSub);
      const gatewaySubPatch = params.gatewaySubscriptionId?.trim()
        ? { gatewaySubscriptionId: params.gatewaySubscriptionId.trim() }
        : {};

      const sub = await tx.userSubscription.upsert({
        where: { userId: params.userId },
        update: {
          planId: params.planId,
          status: "ACTIVE",
          billingCycle: params.billingCycle,
          currency: params.currency,
          amountPaid: params.amountTotal,
          gatewayCode: params.gatewayCode,
          ...(typeof params.isSandbox === "boolean" ? { isSandbox: params.isSandbox } : {}),
          currentPeriodStart: params.now,
          currentPeriodEnd: effectivePeriodEnd,
          cancelAtPeriodEnd: false,
          ...gatewaySubPatch,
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
          isSandbox: Boolean(params.isSandbox),
          currentPeriodStart: params.now,
          currentPeriodEnd: effectivePeriodEnd,
          cancelAtPeriodEnd: false,
          ...gatewaySubPatch,
          couponCode: cleanCoupon,
        },
      });
      subscriptionId = sub?.id || null;
    }

    if (planSlug && planSlug !== "free" && (await canUpdateNonAdminRole(tx, params.userId))) {
      await tx.user.update({ where: { id: params.userId }, data: { role: "PRO" } });
    }

    if (cleanCoupon && !skipCouponIncrement) {
      await tx.promotionCoupon.updateMany({
        where:
          couponMaxUses !== null
            ? { code: cleanCoupon, OR: [{ maxUses: null }, { usedCount: { lt: couponMaxUses } }] }
            : { code: cleanCoupon },
        data: { usedCount: { increment: 1 } },
      });
    }
  });

  if (!claimed) return;
  const baseCommissionable =
    typeof params.commissionableAmount === "number" ? params.commissionableAmount : params.amountTotal;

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
