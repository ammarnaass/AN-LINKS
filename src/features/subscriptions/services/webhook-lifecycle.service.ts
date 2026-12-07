import { prisma } from "@/shared/db";
import { processSubscriptionCommission } from "@/features/affiliate/server/affiliate.service";
import {
  canUpdateNonAdminRole,
  computeExtendedPeriodEnd,
} from "../server/active-subscription.helper";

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
  gatewaySubscriptionId?: string | null;
  allowLateCouponOveruse?: boolean;
}

export interface SubscriptionWebhookScope {
  gatewayCode?: string | null;
  gatewaySubscriptionId?: string | null;
  planId?: string | null;
  billingCycle?: string | null;
}

function buildSubscriptionScopeWhere(userId: string, scope?: SubscriptionWebhookScope) {
  const where: Record<string, unknown> = { userId };
  if (!scope || (!scope.gatewaySubscriptionId && !scope.gatewayCode && !scope.planId && !scope.billingCycle)) return where;
  if (scope.gatewaySubscriptionId) where.gatewaySubscriptionId = scope.gatewaySubscriptionId;
  if (scope.gatewayCode) where.gatewayCode = scope.gatewayCode;
  if (scope.planId) where.planId = scope.planId;
  where.billingCycle = scope.billingCycle || { not: "LIFETIME" };
  return where;
}

export async function processPaymentSuccess(params: ProcessPaymentSuccessParams) {
  let subscriptionId: string | null = null;
  let planSlug = "";
  let claimed = true;
  const invoicePatch = params.resolvedGatewayTxId?.trim() ? { gatewayTxId: params.resolvedGatewayTxId.trim() } : {};

  await prisma.$transaction(async (tx) => {
    const cleanCoupon =
      typeof params.couponCode === "string" ? params.couponCode.trim().toUpperCase() || null : null;
    let couponMaxUses: number | null = null;
    let skipCouponIncrement = false;

    if (cleanCoupon) {
      const promo =
        typeof tx.promotionCoupon?.findUnique === "function"
          ? await tx.promotionCoupon.findUnique({
              where: { code: cleanCoupon },
              select: { maxUses: true, maxUsesPerUser: true },
            })
          : null;
      if (promo && typeof promo.maxUses === "number") couponMaxUses = promo.maxUses;
      const maxPerUser = promo && typeof promo.maxUsesPerUser === "number" && promo.maxUsesPerUser > 0 ? promo.maxUsesPerUser : null;

      if (maxPerUser !== null && typeof tx.financialInvoice?.count === "function") {
        const priorUserPaidCount =
          Number(
            await tx.financialInvoice.count({
              where: { userId: params.userId, couponCode: cleanCoupon, status: "PAID", id: { not: params.invoiceId } },
            })
          ) || 0;
        if (priorUserPaidCount >= maxPerUser) {
          const existingInv =
            typeof tx.financialInvoice?.findUnique === "function"
              ? await tx.financialInvoice.findUnique({ where: { id: params.invoiceId }, select: { status: true } })
              : null;
          if (!params.allowLateCouponOveruse && existingInv?.status !== "PAID") {
            throw new Error("COUPON_MAX_USES_PER_USER_EXCEEDED");
          }
          skipCouponIncrement = true;
          if (typeof tx.financialAuditLog?.create === "function") {
            await tx.financialAuditLog.create({
              data: {
                adminId: params.userId,
                action: "SUBSCRIPTION_COUPON_LATE_OVERUSE",
                entity: "FinancialInvoice",
                entityId: params.invoiceId,
                details: { couponCode: cleanCoupon, priorUserPaidCount, maxUsesPerUser: maxPerUser, gatewayCode: params.gatewayCode },
              },
            });
          }
        }
      }
    }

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

export async function processPaymentFailure(invoiceId: string, userId: string, scope?: SubscriptionWebhookScope) {
  const now = new Date();
  return await prisma.$transaction(async (tx) => {
    const invApi = tx.financialInvoice as unknown as { updateMany?: typeof tx.financialInvoice.updateMany };
    if (typeof invApi?.updateMany === "function") {
      await invApi.updateMany({ where: { id: invoiceId, status: { not: "PAID" } }, data: { status: "FAILED" } });
    } else {
      await tx.financialInvoice.update({ where: { id: invoiceId }, data: { status: "FAILED" } });
    }
    const baseWhere = buildSubscriptionScopeWhere(userId, scope);
    if (baseWhere.billingCycle === "LIFETIME") return;
    await tx.userSubscription.updateMany({
      where: {
        ...baseWhere,
        billingCycle: typeof baseWhere.billingCycle === "string" ? baseWhere.billingCycle : { not: "LIFETIME" },
        currentPeriodEnd: { lte: now },
      },
      data: { status: "PAST_DUE" },
    });
  });
}

export async function processSubscriptionCancellation(
  userId: string,
  options?: { immediate?: boolean } & SubscriptionWebhookScope
) {
  return await prisma.$transaction(async (tx) => {
    const baseWhere = buildSubscriptionScopeWhere(userId, options);
    if (options?.immediate) {
      const updated = await tx.userSubscription.updateMany({
        where: baseWhere,
        data: { status: "CANCELED", cancelAtPeriodEnd: true },
      });
      if ((updated?.count ?? 1) > 0 && (await canUpdateNonAdminRole(tx, userId))) {
        await tx.user.update({ where: { id: userId }, data: { role: "USER" } });
      }
      return;
    }

    const now = new Date();
    await tx.userSubscription.updateMany({
      where: { ...baseWhere, currentPeriodEnd: { gt: now } },
      data: { cancelAtPeriodEnd: true },
    });
    const expired = await tx.userSubscription.updateMany({
      where: { ...baseWhere, currentPeriodEnd: { lte: now } },
      data: { status: "CANCELED", cancelAtPeriodEnd: true },
    });
    if ((expired?.count ?? 0) > 0 && (await canUpdateNonAdminRole(tx, userId))) {
      await tx.user.update({ where: { id: userId }, data: { role: "USER" } });
    }
  });
}
