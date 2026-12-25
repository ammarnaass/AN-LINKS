import { prisma } from "@/shared/db";
import {
  getActiveSubscriptionWhere,
  hasValidSubscriptionPeriod,
  type SubscriptionPeriodCandidate,
} from "@/shared/server";

export interface ExpireStaleSubscriptionsResult {
  expiredCount: number;
  canceledCount: number;
  downgradedUsersCount: number;
}

async function markStaleSubscriptionsAndGrants(
  staleSubs: Array<{ id: string; userId: string; cancelAtPeriodEnd: boolean }>,
  staleGrants: Array<{ id: string; userId: string }>,
  now: Date
): Promise<{ expiredCount: number; canceledCount: number }> {
  const toCancelIds = staleSubs.filter((s) => Boolean(s.cancelAtPeriodEnd)).map((s) => s.id);
  const toExpireIds = staleSubs.filter((s) => !s.cancelAtPeriodEnd).map((s) => s.id);
  let expiredCount = 0;
  let canceledCount = 0;

  if (toExpireIds.length > 0 && typeof prisma.userSubscription.updateMany === "function") {
    const res = await prisma.userSubscription.updateMany({
      where: { id: { in: toExpireIds }, status: { in: ["ACTIVE", "TRIAL"] }, currentPeriodEnd: { lte: now } },
      data: { status: "EXPIRED" },
    });
    expiredCount = res?.count ?? toExpireIds.length;
  }

  if (toCancelIds.length > 0 && typeof prisma.userSubscription.updateMany === "function") {
    const res = await prisma.userSubscription.updateMany({
      where: { id: { in: toCancelIds }, status: { in: ["ACTIVE", "TRIAL"] }, currentPeriodEnd: { lte: now } },
      data: { status: "CANCELED" },
    });
    canceledCount = res?.count ?? toCancelIds.length;
  }

  if (staleGrants.length > 0 && typeof prisma.adminSubscriptionGrant?.updateMany === "function") {
    const res = await prisma.adminSubscriptionGrant.updateMany({
      where: { id: { in: staleGrants.map((g) => g.id) }, status: "ACTIVE", expiresAt: { not: null, lte: now } },
      data: { status: "EXPIRED" },
    });
    expiredCount += res?.count ?? staleGrants.length;
  }

  return { expiredCount, canceledCount };
}

async function downgradeUsersWithoutActivePlan(
  affectedUserIds: string[],
  staleIdSet: Set<string>,
  staleGrantIdSet: Set<string>,
  now: Date
): Promise<number> {
  const [stillActiveRows, stillActiveGrants] = await Promise.all([
    prisma.userSubscription.findMany({
      where: { userId: { in: affectedUserIds }, ...getActiveSubscriptionWhere(now) },
      select: { id: true, userId: true, status: true, billingCycle: true, currentPeriodEnd: true },
    }),
    typeof prisma.adminSubscriptionGrant?.findMany === "function"
      ? prisma.adminSubscriptionGrant.findMany({
          where: {
            userId: { in: affectedUserIds },
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { id: true, userId: true },
        })
      : Promise.resolve([]),
  ]);

  const stillActiveUserIds = new Set<string>();
  for (const row of (stillActiveRows ?? []) as Array<SubscriptionPeriodCandidate & { id?: string; userId?: string }>) {
    if (!row?.userId || (row.id && staleIdSet.has(row.id))) continue;
    const hasPeriodFields =
      row.status !== undefined || row.currentPeriodEnd !== undefined || row.billingCycle !== undefined;
    if (!hasPeriodFields || hasValidSubscriptionPeriod(row, now)) {
      stillActiveUserIds.add(row.userId);
    }
  }
  for (const grantRow of (stillActiveGrants ?? []) as Array<{ id?: string; userId?: string }>) {
    if (!grantRow?.userId || (grantRow.id && staleGrantIdSet.has(grantRow.id))) continue;
    stillActiveUserIds.add(grantRow.userId);
  }

  const usersToDowngrade = affectedUserIds.filter((uid) => !stillActiveUserIds.has(uid));
  if (usersToDowngrade.length === 0 || typeof prisma.user?.updateMany !== "function") return 0;

  const res = await prisma.user.updateMany({
    where: { id: { in: usersToDowngrade }, role: "PRO" },
    data: { role: "USER" },
  });
  const downgradedUsersCount = res?.count ?? 0;

  if (downgradedUsersCount > 0) {
    const { markUserAuthStateInEdge } = await import("@/shared/server");
    await Promise.all(
      usersToDowngrade.map((uid) =>
        Promise.resolve(markUserAuthStateInEdge(uid, { role: "USER" })).catch(() => {})
      )
    );
  }

  return downgradedUsersCount;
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
    where: { status: { in: ["ACTIVE", "TRIAL"] }, billingCycle: { not: "LIFETIME" }, currentPeriodEnd: { lte: now } },
    select: { id: true, userId: true, cancelAtPeriodEnd: true },
    take: 500,
  });

  const staleGrants =
    typeof prisma.adminSubscriptionGrant?.findMany === "function"
      ? await prisma.adminSubscriptionGrant.findMany({
          where: { status: "ACTIVE", expiresAt: { not: null, lte: now } },
          select: { id: true, userId: true },
          take: 500,
        })
      : [];

  if ((!staleSubs || staleSubs.length === 0) && staleGrants.length === 0) {
    return { expiredCount: 0, canceledCount: 0, downgradedUsersCount: 0 };
  }

  const { expiredCount, canceledCount } = await markStaleSubscriptionsAndGrants(staleSubs, staleGrants, now);
  const affectedUserIds = Array.from(
    new Set([...staleSubs.map((s) => s.userId), ...staleGrants.map((g) => g.userId)].filter(Boolean))
  );
  if (affectedUserIds.length === 0) {
    return { expiredCount, canceledCount, downgradedUsersCount: 0 };
  }

  const downgradedUsersCount = await downgradeUsersWithoutActivePlan(
    affectedUserIds,
    new Set(staleSubs.map((s) => s.id)),
    new Set(staleGrants.map((g) => g.id)),
    now
  );

  return { expiredCount: expiredCount + canceledCount, canceledCount, downgradedUsersCount };
}
