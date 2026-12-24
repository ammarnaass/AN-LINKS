import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  EntitlementSource,
  PlanQuotaConfig,
  SubscriptionStatus,
} from "../types/subscription.types";

export interface SubscriptionPeriodCandidate {
  status?: string | null;
  billingCycle?: string | null;
  currentPeriodEnd?: Date | string | null;
}

/** Returns true if a subscription row is ACTIVE/TRIAL and not past its validity window. */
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

export interface EffectiveEntitlementPlan {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string | null;
  badgeEn?: string | null;
  sortOrder?: number;
}

export interface EffectiveEntitlementResult {
  isSubscribed: boolean;
  effectiveSource: EntitlementSource;
  status: SubscriptionStatus;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  plan: EffectiveEntitlementPlan;
  quotas: PlanQuotaConfig;
  grantId?: string | null;
  grantReason?: string | null;
  gatewayCode?: string | null;
  gatewaySubscriptionId?: string | null;
}

const DEFAULT_FREE_QUOTAS: PlanQuotaConfig = {
  maxLinks: 15,
  maxSocials: 4,
  allowCustomDomain: false,
  allowRemoveBranding: false,
  allowAdvancedThemes: false,
  allowDetailedAnalytics: false,
  allowPrioritySupport: false,
  customCssAllowed: false,
  storeCommissionRate: 5.0,
  allowAppointments: false,
  allowOutgoingWebhooks: false,
  allowAiCopilot: false,
};

export function mapPlanQuotaConfig(
  quota: Record<string, unknown> | null | undefined,
  defaults: Partial<PlanQuotaConfig> = {}
): PlanQuotaConfig {
  const base = { ...DEFAULT_FREE_QUOTAS, ...defaults };
  if (!quota) return base;
  return {
    maxLinks: typeof quota.maxLinks === "number" ? quota.maxLinks : base.maxLinks,
    maxSocials: typeof quota.maxSocials === "number" ? quota.maxSocials : base.maxSocials,
    allowCustomDomain: Boolean(quota.allowCustomDomain ?? base.allowCustomDomain),
    allowRemoveBranding: Boolean(quota.allowRemoveBranding ?? base.allowRemoveBranding),
    allowAdvancedThemes: Boolean(quota.allowAdvancedThemes ?? base.allowAdvancedThemes),
    allowDetailedAnalytics: Boolean(quota.allowDetailedAnalytics ?? base.allowDetailedAnalytics),
    allowPrioritySupport: Boolean(quota.allowPrioritySupport ?? base.allowPrioritySupport),
    customCssAllowed: Boolean(quota.customCssAllowed ?? base.customCssAllowed),
    storeCommissionRate:
      typeof quota.storeCommissionRate === "number"
        ? quota.storeCommissionRate
        : base.storeCommissionRate,
    allowAppointments: Boolean(quota.allowAppointments ?? base.allowAppointments),
    allowOutgoingWebhooks: Boolean(quota.allowOutgoingWebhooks ?? base.allowOutgoingWebhooks),
    allowAiCopilot: Boolean(quota.allowAiCopilot ?? base.allowAiCopilot),
  };
}

function isGrantValid(
  grant: { status?: string | null; expiresAt?: Date | string | null } | null | undefined,
  now: Date
): boolean {
  if (!grant || String(grant.status || "").toUpperCase() !== "ACTIVE") return false;
  if (!grant.expiresAt) return true;
  const end = grant.expiresAt instanceof Date ? grant.expiresAt : new Date(grant.expiresAt);
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime();
}

function normalizeStatus(raw?: string | null): SubscriptionStatus {
  const upper = String(raw || "").toUpperCase();
  if (upper === "ACTIVE" || upper === "TRIAL" || upper === "PAST_DUE" || upper === "CANCELED" || upper === "EXPIRED") {
    return upper;
  }
  return "FREE";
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

  const subOrder = sub?.plan?.sortOrder ?? 0;
  const grantOrder = grant?.plan?.sortOrder ?? 0;
  const preferGrant = grantValid && (!subValid || grantOrder >= subOrder);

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
      plan: {
        id: grant.plan.id,
        slug: grant.plan.slug,
        nameAr: grant.plan.nameAr,
        nameEn: grant.plan.nameEn,
        badgeAr: grant.plan.badgeAr,
        badgeEn: (grant.plan as { badgeEn?: string | null }).badgeEn ?? null,
        sortOrder: grant.plan.sortOrder,
      },
      quotas: mapPlanQuotaConfig(grant.plan.quotas as unknown as Record<string, unknown>, {
        maxLinks: 50,
        maxSocials: 15,
        allowAppointments: true,
      }),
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
      status: normalizeStatus(sub.status),
      billingCycle: sub.billingCycle,
      currency: sub.currency,
      amountPaid: sub.amountPaid,
      currentPeriodEnd: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      plan: {
        id: sub.plan.id,
        slug: sub.plan.slug,
        nameAr: sub.plan.nameAr,
        nameEn: sub.plan.nameEn,
        badgeAr: sub.plan.badgeAr,
        badgeEn: (sub.plan.quotas ? (sub.plan as { badgeEn?: string | null }).badgeEn : null) ?? null,
        sortOrder: sub.plan.sortOrder,
      },
      quotas: mapPlanQuotaConfig(sub.plan.quotas as unknown as Record<string, unknown>, {
        maxLinks: 50,
        maxSocials: 15,
        allowAppointments: true,
      }),
      gatewayCode,
      gatewaySubscriptionId: sub.gatewaySubscriptionId ?? null,
    };
  }

  const freeQuotas = mapPlanQuotaConfig(
    freePlan?.quotas as unknown as Record<string, unknown> | undefined
  );
  return {
    isSubscribed: false,
    effectiveSource: "FREE",
    status: sub ? normalizeStatus(sub.status) : "FREE",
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
    quotas: freeQuotas,
    gatewayCode: sub?.gatewayCode ?? null,
    gatewaySubscriptionId: sub?.gatewaySubscriptionId ?? null,
  };
}
