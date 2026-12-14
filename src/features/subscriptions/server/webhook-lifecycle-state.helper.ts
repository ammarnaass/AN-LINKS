import { prisma } from "@/shared/db";
import { canUpdateNonAdminRole } from "./active-subscription.helper";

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
