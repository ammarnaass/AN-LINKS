import { prisma } from "@/shared/db";
import { hasValidSubscriptionPeriod } from "./active-subscription.helper";

export const FREE_THEME_KEYS = new Set([
  "layanDark",
  "rawabetLight",
  "pureWhite",
  "slateMinimal",
  "default",
]);

export interface CreatorQuotaEntitlements {
  isSubscribed: boolean;
  maxLinks: number;
  maxSocials: number;
  allowCustomDomain: boolean;
  allowAdvancedThemes: boolean;
  customCssAllowed: boolean;
  allowRemoveBranding: boolean;
  allowDetailedAnalytics: boolean;
  allowAiCopilot: boolean;
  storeCommissionRate: number;
}

/** Loads active subscription quotas with free-tier fallback safely without assuming extra fields. */
export async function getCreatorQuotaEntitlements(
  userId: string
): Promise<CreatorQuotaEntitlements> {
  const [sub, freePlan] = await Promise.all([
    typeof prisma.userSubscription?.findUnique === "function"
      ? prisma.userSubscription.findUnique({
          where: { userId },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
    typeof prisma.subscriptionPlan?.findFirst === "function"
      ? prisma.subscriptionPlan.findFirst({
          where: { slug: "free" },
          include: { quotas: true },
        })
      : Promise.resolve(null),
  ]);

  if (sub && hasValidSubscriptionPeriod(sub)) {
    const q = sub.plan?.quotas;
    return {
      isSubscribed: true,
      maxLinks: q?.maxLinks ?? 50,
      maxSocials: 20,
      allowCustomDomain: Boolean(q?.allowCustomDomain),
      allowAdvancedThemes: Boolean(q?.allowAdvancedThemes),
      customCssAllowed: Boolean(q?.customCssAllowed),
      allowRemoveBranding: Boolean(q?.allowRemoveBranding),
      allowDetailedAnalytics: Boolean(q?.allowDetailedAnalytics),
      allowAiCopilot: Boolean(q?.allowAiCopilot),
      storeCommissionRate: q?.storeCommissionRate ?? 5.0,
    };
  }

  const fq = freePlan?.quotas;
  return {
    isSubscribed: false,
    maxLinks: fq?.maxLinks ?? 5,
    maxSocials: 4,
    allowCustomDomain: Boolean(fq?.allowCustomDomain ?? false),
    allowAdvancedThemes: Boolean(fq?.allowAdvancedThemes ?? false),
    customCssAllowed: Boolean(fq?.customCssAllowed ?? false),
    allowRemoveBranding: Boolean(fq?.allowRemoveBranding ?? false),
    allowDetailedAnalytics: Boolean(fq?.allowDetailedAnalytics ?? false),
    allowAiCopilot: Boolean(fq?.allowAiCopilot ?? false),
    storeCommissionRate: fq?.storeCommissionRate ?? 10.0,
  };
}

/** Returns true when a PATCH /api/profile body requests paid advanced-theme or custom-background styling. */
export function isAdvancedProfilePatch(body: Record<string, unknown>): boolean {
  if (typeof body.customBackground === "string" && body.customBackground.trim().length > 0) {
    return true;
  }
  if (body.backgroundType === "IMAGE" || body.backgroundType === "GRADIENT") {
    return true;
  }
  if (body.layoutMode === "BENTO_2D") {
    return true;
  }
  if (typeof body.themeKey === "string" && body.themeKey.trim() && !FREE_THEME_KEYS.has(body.themeKey.trim())) {
    return true;
  }
  return false;
}
