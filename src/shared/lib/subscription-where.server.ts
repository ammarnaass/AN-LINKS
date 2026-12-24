/**
 * Builds a Prisma `where` filter matching active or trial subscriptions
 * whose billing period is still valid (or LIFETIME).
 */
export function getActiveSubscriptionWhere(now: Date = new Date()) {
  return {
    status: { in: ["ACTIVE", "TRIAL"] as string[] },
    OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
  };
}

/**
 * Shared Prisma `where` condition for active/trial non-expired subscriptions.
 * Uses a getter for `OR` so `new Date()` is evaluated freshly per query.
 */
export const ACTIVE_SUBSCRIPTION_WHERE = {
  status: { in: ["ACTIVE", "TRIAL"] as string[] },
  get OR() {
    return [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: new Date() } }];
  },
};

/**
 * Builds a Prisma `where` filter matching active complimentary admin grants
 * that have not passed their expiration date (`expiresAt === null` for LIFETIME).
 */
export function getActiveAdminGrantWhere(now: Date = new Date()) {
  return {
    status: "ACTIVE",
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
}
