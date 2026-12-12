import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import {
  ACTIVE_SUBSCRIPTION_WHERE,
  getActiveSubscriptionWhere,
} from "@/shared/server";

export {
  ACTIVE_SUBSCRIPTION_WHERE,
  getActiveSubscriptionWhere,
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

/** Resolves effective subscription status & quotas for a user, honoring active trials/lifetime plans. */

export interface SubscriptionPeriodCandidate {
  status?: string | null;
  billingCycle?: string | null;
  currentPeriodEnd?: Date | string | null;
}

/**
 * Checks in-memory whether a subscription record currently grants active access.
 */
export function hasValidSubscriptionPeriod(
  sub: SubscriptionPeriodCandidate | null | undefined,
  now: Date = new Date()
): boolean {
  if (!sub) return false;
  const status = String(sub.status || "").toUpperCase();
  if (status !== "ACTIVE" && status !== "TRIAL") return false;
  if (String(sub.billingCycle || "").toUpperCase() === "LIFETIME") return true;
  if (!sub.currentPeriodEnd) return false;
  const end =
    sub.currentPeriodEnd instanceof Date
      ? sub.currentPeriodEnd
      : new Date(sub.currentPeriodEnd);
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime();
}

export interface ExpireStaleSubscriptionsResult {
  expiredCount: number;
  canceledCount: number;
  downgradedUsersCount: number;
}

/**
 * Transitions overdue non-LIFETIME subscriptions to EXPIRED (or CANCELED if
 * cancelAtPeriodEnd is set) and downgrades PRO users to USER when no active
 * subscription remains, without ever modifying ADMIN accounts.
 */
export async function expireStaleUserSubscriptions(
  now: Date = new Date()
): Promise<ExpireStaleSubscriptionsResult> {
  if (typeof prisma.userSubscription?.findMany !== "function") {
    return { expiredCount: 0, canceledCount: 0, downgradedUsersCount: 0 };
  }

  const staleSubs = await prisma.userSubscription.findMany({
    where: {
      status: { in: ["ACTIVE", "TRIAL"] },
      billingCycle: { not: "LIFETIME" },
      currentPeriodEnd: { lte: now },
    },
    select: { id: true, userId: true, cancelAtPeriodEnd: true },
    take: 500,
  });

  if (!staleSubs || staleSubs.length === 0) {
    return { expiredCount: 0, canceledCount: 0, downgradedUsersCount: 0 };
  }

  const toCancelIds = staleSubs.filter((s) => Boolean(s.cancelAtPeriodEnd)).map((s) => s.id);
  const toExpireIds = staleSubs.filter((s) => !s.cancelAtPeriodEnd).map((s) => s.id);

  let expiredCount = 0;
  let canceledCount = 0;

  if (toExpireIds.length > 0 && typeof prisma.userSubscription.updateMany === "function") {
    const res = await prisma.userSubscription.updateMany({
      where: {
        id: { in: toExpireIds },
        status: { in: ["ACTIVE", "TRIAL"] },
        currentPeriodEnd: { lte: now },
      },
      data: { status: "EXPIRED" },
    });
    expiredCount = res?.count ?? toExpireIds.length;
  }

  if (toCancelIds.length > 0 && typeof prisma.userSubscription.updateMany === "function") {
    const res = await prisma.userSubscription.updateMany({
      where: {
        id: { in: toCancelIds },
        status: { in: ["ACTIVE", "TRIAL"] },
        currentPeriodEnd: { lte: now },
      },
      data: { status: "CANCELED" },
    });
    canceledCount = res?.count ?? toCancelIds.length;
  }

  const affectedUserIds = Array.from(new Set(staleSubs.map((s) => s.userId).filter(Boolean)));
  if (affectedUserIds.length === 0) {
    return { expiredCount, canceledCount, downgradedUsersCount: 0 };
  }

  const staleIdSet = new Set(staleSubs.map((s) => s.id));
  const stillActiveRows =
    (await prisma.userSubscription.findMany({
      where: {
        userId: { in: affectedUserIds },
        ...getActiveSubscriptionWhere(now),
      },
      select: {
        id: true,
        userId: true,
        status: true,
        billingCycle: true,
        currentPeriodEnd: true,
      },
    })) ?? [];

  const stillActiveUserIds = new Set<string>();
  for (const row of stillActiveRows as Array<SubscriptionPeriodCandidate & { id?: string; userId?: string }>) {
    if (!row?.userId) continue;
    if (row.id && staleIdSet.has(row.id)) continue;
    const hasPeriodFields =
      row.status !== undefined || row.currentPeriodEnd !== undefined || row.billingCycle !== undefined;
    if (!hasPeriodFields || hasValidSubscriptionPeriod(row, now)) {
      stillActiveUserIds.add(row.userId);
    }
  }

  const usersToDowngrade = affectedUserIds.filter((uid) => !stillActiveUserIds.has(uid));
  let downgradedUsersCount = 0;

  if (usersToDowngrade.length > 0 && typeof prisma.user?.updateMany === "function") {
    const res = await prisma.user.updateMany({
      where: {
        id: { in: usersToDowngrade },
        role: "PRO",
      },
      data: { role: "USER" },
    });
    downgradedUsersCount = res?.count ?? 0;
  }

  return {
    expiredCount: expiredCount + canceledCount,
    canceledCount,
    downgradedUsersCount,
  };
}
