import type { Prisma } from "@prisma/client";
import {
  ACTIVE_SUBSCRIPTION_WHERE,
  getActiveSubscriptionWhere,
  hasValidSubscriptionPeriod,
  type SubscriptionPeriodCandidate,
} from "@/shared/server";
import {
  expireStaleUserSubscriptions,
  type ExpireStaleSubscriptionsResult,
} from "./expire-subscriptions.helper";

export {
  ACTIVE_SUBSCRIPTION_WHERE,
  getActiveSubscriptionWhere,
  hasValidSubscriptionPeriod,
  expireStaleUserSubscriptions,
  type SubscriptionPeriodCandidate,
  type ExpireStaleSubscriptionsResult,
};

/** Computes extended periodEnd preserving remaining paid days on early renewal/upgrade. */
export function computeExtendedPeriodEnd(
  now: Date,
  periodEnd: Date,
  billingCycle: string,
  existing?: { currentPeriodEnd?: Date | string | null; billingCycle?: string | null } | null
): Date {
  if (billingCycle === "LIFETIME" || existing?.billingCycle === "LIFETIME" || !existing?.currentPeriodEnd) {
    return periodEnd;
  }
  const existingEnd = new Date(existing.currentPeriodEnd);
  if (Number.isNaN(existingEnd.getTime()) || existingEnd.getTime() <= now.getTime()) {
    return periodEnd;
  }
  const durationMs = Math.max(0, periodEnd.getTime() - now.getTime());
  return new Date(existingEnd.getTime() + durationMs);
}

/** Returns true when the user does not hold ADMIN role (safe to change between USER/PRO). */
export async function canUpdateNonAdminRole(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  if (typeof tx.user?.findUnique !== "function") return true;
  const currentUser = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
  return currentUser?.role !== "ADMIN";
}
