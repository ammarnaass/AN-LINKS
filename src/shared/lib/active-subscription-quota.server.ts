import { prisma } from "@/shared/db";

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
    maxLinks: fq?.maxLinks ?? 15,
    maxSocials: 4,
    allowCustomDomain: Boolean(fq?.allowCustomDomain ?? false),
    allowAdvancedThemes: Boolean(fq?.allowAdvancedThemes ?? false),
    customCssAllowed: Boolean(fq?.customCssAllowed ?? false),
    allowRemoveBranding: Boolean(fq?.allowRemoveBranding ?? false),
    allowDetailedAnalytics: Boolean(fq?.allowDetailedAnalytics ?? false),
    allowAiCopilot: Boolean(fq?.allowAiCopilot ?? false),
    storeCommissionRate: fq?.storeCommissionRate ?? 5.0,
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

/** Loads active user subscription summary and usage counts with free-tier fallback. */
export async function getActiveSubscription(userId: string) {
  const [sub, linksCount, socialsCount] = await Promise.all([
    prisma.userSubscription.findUnique({
      where: { userId },
      include: { plan: { include: { quotas: true } } },
    }),
    prisma.link.count({ where: { userId, isArchived: false } }),
    prisma.socialLink.count({ where: { userId } }),
  ]);

  const isPeriodValid = Boolean(
    sub &&
      (sub.billingCycle === "LIFETIME" ||
        !sub.currentPeriodEnd ||
        new Date(sub.currentPeriodEnd).getTime() > Date.now())
  );

  if (sub && (sub.status === "ACTIVE" || sub.status === "TRIAL") && isPeriodValid) {
    const quota = sub.plan.quotas;
    return {
      isSubscribed: true,
      plan: { id: sub.plan.id, slug: sub.plan.slug, nameAr: sub.plan.nameAr, nameEn: sub.plan.nameEn, badgeAr: sub.plan.badgeAr },
      status: sub.status,
      billingCycle: sub.billingCycle,
      currency: sub.currency,
      amountPaid: sub.amountPaid,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      quotas: {
        links: { used: linksCount, max: quota?.maxLinks ?? 50 },
        socials: { used: socialsCount, max: 20 },
        customDomain: quota?.allowCustomDomain ?? false,
        advancedThemes: quota?.allowAdvancedThemes ?? false,
        removeBranding: quota?.allowRemoveBranding ?? false,
        detailedAnalytics: quota?.allowDetailedAnalytics ?? false,
        allowAppointments: quota?.allowAppointments ?? true,
        allowAiCopilot: quota?.allowAiCopilot ?? false,
        allowOutgoingWebhooks: quota?.allowOutgoingWebhooks ?? false,
        storeCommissionRate: quota?.storeCommissionRate ?? 5.0,
      },
    };
  }

  const freePlan = await prisma.subscriptionPlan.findFirst({ where: { slug: "free" }, include: { quotas: true } });
  const quota = freePlan?.quotas;
  return {
    isSubscribed: false,
    plan: { id: freePlan?.id ?? "free", slug: "free", nameAr: freePlan?.nameAr ?? "الباقة المجانية", nameEn: freePlan?.nameEn ?? "Free Tier", badgeAr: null },
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currency: "SAR",
    amountPaid: 0,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    quotas: {
      links: { used: linksCount, max: quota?.maxLinks ?? 15 },
      socials: { used: socialsCount, max: 4 },
      customDomain: quota?.allowCustomDomain ?? false,
      advancedThemes: quota?.allowAdvancedThemes ?? false,
      removeBranding: quota?.allowRemoveBranding ?? false,
      detailedAnalytics: quota?.allowDetailedAnalytics ?? false,
      allowAppointments: quota?.allowAppointments ?? false,
      allowAiCopilot: quota?.allowAiCopilot ?? false,
      allowOutgoingWebhooks: quota?.allowOutgoingWebhooks ?? false,
      storeCommissionRate: quota?.storeCommissionRate ?? 5.0,
    },
  };
}
