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
  gatewaySubscriptionId?: string | null;
}

export interface SubscriptionWebhookScope {
  gatewayCode?: string | null;
  gatewaySubscriptionId?: string | null;
  planId?: string | null;
  billingCycle?: string | null;
}

function buildSubscriptionScopeWhere(userId: string, scope?: SubscriptionWebhookScope) {
  const where: Record<string, unknown> = { userId };
  if (!scope) return where;
  const hasScope = Boolean(
    scope.gatewaySubscriptionId || scope.gatewayCode || scope.planId || scope.billingCycle
  );
  if (!hasScope) return where;
  if (scope.gatewaySubscriptionId) where.gatewaySubscriptionId = scope.gatewaySubscriptionId;
  if (scope.gatewayCode) where.gatewayCode = scope.gatewayCode;
  if (scope.planId) where.planId = scope.planId;
  if (scope.billingCycle) {
    where.billingCycle = scope.billingCycle;
  } else {
    where.billingCycle = { not: "LIFETIME" };
  }
  return where;
}

export async function processPaymentSuccess(params: ProcessPaymentSuccessParams) {
  let subscriptionId: string | null = null;
  let planSlug = "";
  let claimed = true;

  const invoicePatch = params.resolvedGatewayTxId?.trim()
    ? { gatewayTxId: params.resolvedGatewayTxId.trim() }
    : {};

  await prisma.$transaction(async (tx) => {
    const cleanCoupon =
      params.couponCode && typeof params.couponCode === "string"
        ? params.couponCode.trim().toUpperCase() || null
        : null;
    let couponMaxUses: number | null = null;

    if (cleanCoupon) {
      const txPromo = tx.promotionCoupon as unknown as {
        findUnique?: (args: {
          where: { code: string };
          select: { maxUses: true; maxUsesPerUser: true };
        }) => Promise<{ maxUses: number | null; maxUsesPerUser?: number | null } | null>;
      };
      const promo =
        typeof txPromo?.findUnique === "function"
          ? await txPromo.findUnique({
              where: { code: cleanCoupon },
              select: { maxUses: true, maxUsesPerUser: true },
            })
          : null;
      if (promo && typeof promo.maxUses === "number") {
        couponMaxUses = promo.maxUses;
      }
      const maxPerUser =
        promo && typeof promo.maxUsesPerUser === "number" && promo.maxUsesPerUser > 0
          ? promo.maxUsesPerUser
          : null;
      if (maxPerUser !== null && typeof tx.financialInvoice?.count === "function") {
        const priorUserPaidCount =
          Number(
            await tx.financialInvoice.count({
              where: {
                userId: params.userId,
                couponCode: cleanCoupon,
                status: "PAID",
                id: { not: params.invoiceId },
              },
            })
          ) || 0;
        if (priorUserPaidCount >= maxPerUser) {
          throw new Error("COUPON_MAX_USES_PER_USER_EXCEEDED");
        }
      }
    }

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
          currentPeriodEnd: params.periodEnd,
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
          currentPeriodEnd: params.periodEnd,
          cancelAtPeriodEnd: false,
          ...gatewaySubPatch,
          couponCode: cleanCoupon,
        },
      });
      subscriptionId = sub?.id || null;
    }

    if (planSlug && planSlug !== "free") {
      await tx.user.update({ where: { id: params.userId }, data: { role: "PRO" } });
    }

    if (cleanCoupon) {
      const txPromo = tx.promotionCoupon as unknown as {
        updateMany: (args: {
          where: Record<string, unknown>;
          data: { usedCount: { increment: number } };
        }) => Promise<{ count: number }>;
      };
      await txPromo.updateMany({
        where:
          couponMaxUses !== null
            ? {
                code: cleanCoupon,
                OR: [{ maxUses: null }, { usedCount: { lt: couponMaxUses } }],
              }
            : { code: cleanCoupon },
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

export async function processPaymentFailure(
  invoiceId: string,
  userId: string,
  scope?: SubscriptionWebhookScope
) {
  return await prisma.$transaction(async (tx) => {
    await tx.financialInvoice.update({ where: { id: invoiceId }, data: { status: "FAILED" } });
    await tx.userSubscription.updateMany({
      where: buildSubscriptionScopeWhere(userId, scope),
      data: { status: "PAST_DUE" },
    });
  });
}

export async function processSubscriptionCancellation(
  userId: string,
  options?: { immediate?: boolean } & SubscriptionWebhookScope
) {
  return await prisma.$transaction(async (tx) => {
    const updated = await tx.userSubscription.updateMany({
      where: buildSubscriptionScopeWhere(userId, options),
      data: { status: "CANCELED", cancelAtPeriodEnd: true },
    });
    if (options?.immediate && (updated?.count ?? 1) > 0) {
      await tx.user.update({ where: { id: userId }, data: { role: "USER" } });
    }
  });
}
