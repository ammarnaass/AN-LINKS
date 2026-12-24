import { prisma } from "@/shared/db";
import type { EntitlementSource, SubscriptionStatus } from "../types/subscription.types";
import {
  hasValidSubscriptionPeriod,
  resolveEffectiveEntitlement,
  type SubscriptionPeriodCandidate,
} from "./effective-entitlement.helper";

export { hasValidSubscriptionPeriod, type SubscriptionPeriodCandidate };

export const FREE_THEME_KEYS = new Set([
  "layanDark",
  "rawabetLight",
  "pureWhite",
  "slateMinimal",
  "default",
]);

export interface CreatorQuotaEntitlements {
  isSubscribed: boolean;
  effectiveSource: EntitlementSource;
  maxLinks: number;
  maxSocials: number;
  allowCustomDomain: boolean;
  allowAdvancedThemes: boolean;
  customCssAllowed: boolean;
  allowRemoveBranding: boolean;
  allowDetailedAnalytics: boolean;
  allowPrioritySupport: boolean;
  allowAppointments: boolean;
  allowOutgoingWebhooks: boolean;
  allowAiCopilot: boolean;
  storeCommissionRate: number;
}

/** Loads effective subscription quotas (UserSubscription + AdminSubscriptionGrant) with free fallback. */
export async function getCreatorQuotaEntitlements(
  userId: string
): Promise<CreatorQuotaEntitlements> {
  const entitlement = await resolveEffectiveEntitlement(prisma, userId);
  return {
    isSubscribed: entitlement.isSubscribed,
    effectiveSource: entitlement.effectiveSource,
    maxLinks: entitlement.quotas.maxLinks,
    maxSocials: entitlement.quotas.maxSocials,
    allowCustomDomain: entitlement.quotas.allowCustomDomain,
    allowAdvancedThemes: entitlement.quotas.allowAdvancedThemes,
    customCssAllowed: entitlement.quotas.customCssAllowed,
    allowRemoveBranding: entitlement.quotas.allowRemoveBranding,
    allowDetailedAnalytics: entitlement.quotas.allowDetailedAnalytics,
    allowPrioritySupport: entitlement.quotas.allowPrioritySupport,
    allowAppointments: entitlement.quotas.allowAppointments,
    allowOutgoingWebhooks: entitlement.quotas.allowOutgoingWebhooks,
    allowAiCopilot: entitlement.quotas.allowAiCopilot,
    storeCommissionRate: entitlement.quotas.storeCommissionRate,
  };
}

/** Returns true when a PATCH /api/profile body requests paid advanced-theme or custom-background styling. */
export function isAdvancedProfilePatch(body: Record<string, unknown>): boolean {
  if (typeof body.customBackground === "string" && body.customBackground.trim().length > 0) return true;
  if (body.backgroundType === "IMAGE" || body.backgroundType === "GRADIENT") return true;
  if (body.layoutMode === "BENTO_2D") return true;
  if (typeof body.themeKey === "string" && body.themeKey.trim() && !FREE_THEME_KEYS.has(body.themeKey.trim())) {
    return true;
  }
  return false;
}

export interface ActiveSubscriptionSummary {
  isSubscribed: boolean;
  effectiveSource: EntitlementSource;
  plan: { id: string; slug: string; nameAr: string; nameEn: string; badgeAr: string | null; badgeEn?: string | null };
  status: SubscriptionStatus;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  grantReason?: string | null;
  quotas: {
    links: { used: number; max: number };
    socials: { used: number; max: number };
    customDomain: boolean;
    advancedThemes: boolean;
    removeBranding: boolean;
    detailedAnalytics: boolean;
    allowAppointments: boolean;
    allowAiCopilot: boolean;
    allowOutgoingWebhooks: boolean;
    allowPrioritySupport: boolean;
    customCssAllowed: boolean;
    storeCommissionRate: number;
  };
}

/** Loads active user subscription summary and usage counts with free-tier fallback. */
export async function getActiveSubscription(userId: string): Promise<ActiveSubscriptionSummary> {
  const [entitlement, linksCount, socialsCount] = await Promise.all([
    resolveEffectiveEntitlement(prisma, userId),
    typeof prisma.link?.count === "function"
      ? prisma.link.count({ where: { userId, isArchived: false } })
      : Promise.resolve(0),
    typeof prisma.socialLink?.count === "function"
      ? prisma.socialLink.count({ where: { userId } })
      : Promise.resolve(0),
  ]);

  return {
    isSubscribed: entitlement.isSubscribed,
    effectiveSource: entitlement.effectiveSource,
    plan: {
      id: entitlement.plan.id,
      slug: entitlement.plan.slug,
      nameAr: entitlement.plan.nameAr,
      nameEn: entitlement.plan.nameEn,
      badgeAr: entitlement.plan.badgeAr,
      badgeEn: entitlement.plan.badgeEn ?? null,
    },
    status: entitlement.status,
    billingCycle: entitlement.billingCycle,
    currency: entitlement.currency,
    amountPaid: entitlement.amountPaid,
    currentPeriodEnd: entitlement.currentPeriodEnd,
    cancelAtPeriodEnd: entitlement.cancelAtPeriodEnd,
    grantReason: entitlement.grantReason ?? null,
    quotas: {
      links: { used: linksCount, max: entitlement.quotas.maxLinks },
      socials: { used: socialsCount, max: entitlement.quotas.maxSocials },
      customDomain: entitlement.quotas.allowCustomDomain,
      advancedThemes: entitlement.quotas.allowAdvancedThemes,
      removeBranding: entitlement.quotas.allowRemoveBranding,
      detailedAnalytics: entitlement.quotas.allowDetailedAnalytics,
      allowAppointments: entitlement.quotas.allowAppointments,
      allowAiCopilot: entitlement.quotas.allowAiCopilot,
      allowOutgoingWebhooks: entitlement.quotas.allowOutgoingWebhooks,
      allowPrioritySupport: entitlement.quotas.allowPrioritySupport,
      customCssAllowed: entitlement.quotas.customCssAllowed,
      storeCommissionRate: entitlement.quotas.storeCommissionRate,
    },
  };
}
