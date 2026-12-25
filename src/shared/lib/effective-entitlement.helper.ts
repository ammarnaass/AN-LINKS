import type { Prisma, PrismaClient } from "@prisma/client";
import {
  type EffectiveEntitlementPlan,
  type EffectiveEntitlementResult,
  type SubscriptionPeriodCandidate,
  hasValidSubscriptionPeriod,
  isGrantValid,
  mapPlanQuotaConfig,
  normalizeEntitlementStatus,
} from "./effective-entitlement.types";

export type {
  EffectiveEntitlementPlan,
  EffectiveEntitlementResult,
  SubscriptionPeriodCandidate,
};
export { hasValidSubscriptionPeriod, mapPlanQuotaConfig };

const PAID_QUOTA_DEFAULTS = {
  maxLinks: 50,
  maxSocials: 15,
  allowAppointments: true,
};

function mapPlanMeta(plan: {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string | null;
  sortOrder?: number;
  badgeEn?: string | null;
}, includeBadgeEn = true): EffectiveEntitlementPlan {
  return {
    id: plan.id,
    slug: plan.slug,
    nameAr: plan.nameAr,
    nameEn: plan.nameEn,
    badgeAr: plan.badgeAr,
    badgeEn: includeBadgeEn ? (plan.badgeEn ?? null) : null,
    sortOrder: plan.sortOrder,
  };
}

/**
 * Resolves the effective active plan & quotas for a user across paid UserSubscription
 * and complimentary AdminSubscriptionGrant records, always treating `slug === "free"` as unsubscribed.
 */
export async function resolveEffectiveEntitlement(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  now: Date = new Date()
): Promise<EffectiveEntitlementResult> {
  const [sub, grant, freePlan] = await Promise.all([
    typeof db.userSubscription?.findUnique === "function"
      ? db.userSubscription.findUnique({
          where: { userId },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
    typeof db.adminSubscriptionGrant?.findFirst === "function"
      ? db.adminSubscriptionGrant.findFirst({
          where: {
            userId,
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: [{ createdAt: "desc" }],
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
    typeof db.subscriptionPlan?.findFirst === "function"
      ? db.subscriptionPlan.findFirst({
          where: { slug: "free" },
          include: { quotas: true },
        })
      : Promise.resolve(null),
  ]);

  const subValid = Boolean(sub && sub.plan?.slug !== "free" && hasValidSubscriptionPeriod(sub, now));
  const grantValid = Boolean(grant && grant.plan?.slug !== "free" && isGrantValid(grant, now));
  const preferGrant = grantValid && (!subValid || (grant?.plan?.sortOrder ?? 0) >= (sub?.plan?.sortOrder ?? 0));

  if (preferGrant && grant?.plan) {
    return {
      isSubscribed: true,
      effectiveSource: "ADMIN_GRANT",
      status: "ACTIVE",
      billingCycle: grant.billingCycle || "CUSTOM",
      currency: "USD",
      amountPaid: 0,
      currentPeriodEnd: grant.expiresAt ? new Date(grant.expiresAt) : null,
      cancelAtPeriodEnd: false,
      plan: mapPlanMeta(grant.plan as { id: string; slug: string; nameAr: string; nameEn: string; badgeAr: string | null; sortOrder?: number; badgeEn?: string | null }),
      quotas: mapPlanQuotaConfig(grant.plan.quotas as unknown as Record<string, unknown>, PAID_QUOTA_DEFAULTS),
      grantId: grant.id,
      grantReason: grant.reason,
      gatewayCode: sub?.gatewayCode ?? null,
      gatewaySubscriptionId: sub?.gatewaySubscriptionId ?? null,
    };
  }

  if (subValid && sub?.plan) {
    const gatewayCode = sub.gatewayCode || null;
    const isManual = String(gatewayCode || "").toUpperCase() === "MANUAL_ADMIN";
    return {
      isSubscribed: true,
      effectiveSource: isManual ? "MANUAL_ADMIN" : "GATEWAY",
      status: normalizeEntitlementStatus(sub.status),
      billingCycle: sub.billingCycle,
      currency: sub.currency,
      amountPaid: sub.amountPaid,
      currentPeriodEnd: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      plan: mapPlanMeta(sub.plan as { id: string; slug: string; nameAr: string; nameEn: string; badgeAr: string | null; sortOrder?: number; badgeEn?: string | null }, Boolean(sub.plan.quotas)),
      quotas: mapPlanQuotaConfig(sub.plan.quotas as unknown as Record<string, unknown>, PAID_QUOTA_DEFAULTS),
      gatewayCode,
      gatewaySubscriptionId: sub.gatewaySubscriptionId ?? null,
    };
  }

  return {
    isSubscribed: false,
    effectiveSource: "FREE",
    status: sub ? normalizeEntitlementStatus(sub.status) : "FREE",
    billingCycle: sub?.billingCycle || "MONTHLY",
    currency: sub?.currency || "USD",
    amountPaid: sub?.amountPaid ?? 0,
    currentPeriodEnd: sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
    cancelAtPeriodEnd: Boolean(sub?.cancelAtPeriodEnd),
    plan: {
      id: freePlan?.id ?? "free",
      slug: "free",
      nameAr: freePlan?.nameAr ?? "الباقة المجانية",
      nameEn: freePlan?.nameEn ?? "Free",
      badgeAr: null,
      badgeEn: null,
      sortOrder: 1,
    },
    quotas: mapPlanQuotaConfig(freePlan?.quotas as unknown as Record<string, unknown> | undefined),
    gatewayCode: sub?.gatewayCode ?? null,
    gatewaySubscriptionId: sub?.gatewaySubscriptionId ?? null,
  };
}
