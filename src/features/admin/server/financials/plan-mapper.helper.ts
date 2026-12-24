import { Prisma } from "@prisma/client";
import { normalizeLocalizedFeaturesJson } from "@/shared/types/subscription.types";
import type {
  AdminPlanPriceItem,
  AdminPlanQuotaConfig,
  AdminSubscriptionPlanItem,
} from "../../types/admin.types";

export const DEFAULT_QUOTAS: AdminPlanQuotaConfig = {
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

const QUOTA_FIELDS = [
  "maxLinks",
  "maxSocials",
  "allowCustomDomain",
  "allowRemoveBranding",
  "allowAdvancedThemes",
  "allowDetailedAnalytics",
  "allowPrioritySupport",
  "customCssAllowed",
  "storeCommissionRate",
  "allowAppointments",
  "allowOutgoingWebhooks",
  "allowAiCopilot",
] as const;

export function buildQuotaUpdate(q?: Partial<AdminPlanQuotaConfig>): Prisma.PlanQuotaUpdateInput {
  if (!q) return {};
  const data: Record<string, unknown> = {};
  for (const k of QUOTA_FIELDS) if (q[k] !== undefined) data[k] = q[k];
  return data as Prisma.PlanQuotaUpdateInput;
}

export function buildQuotaCreate(
  planId: string,
  q?: Partial<AdminPlanQuotaConfig>
): Prisma.PlanQuotaUncheckedCreateInput {
  const quotas: AdminPlanQuotaConfig = { ...DEFAULT_QUOTAS };
  for (const k of QUOTA_FIELDS) {
    const val = q?.[k];
    if (val !== undefined) {
      (quotas as unknown as Record<string, unknown>)[k] = val;
    }
  }
  return { planId, ...quotas } as Prisma.PlanQuotaUncheckedCreateInput;
}

export function extractQuotas(
  q: (Prisma.PlanQuotaGetPayload<Record<string, never>> & { maxSocials?: number | null }) | null
): AdminPlanQuotaConfig {
  if (!q) return DEFAULT_QUOTAS;
  return {
    maxLinks: q.maxLinks,
    maxSocials: typeof q.maxSocials === "number" ? q.maxSocials : 4,
    allowCustomDomain: q.allowCustomDomain,
    allowRemoveBranding: q.allowRemoveBranding,
    allowAdvancedThemes: q.allowAdvancedThemes,
    allowDetailedAnalytics: q.allowDetailedAnalytics,
    allowPrioritySupport: q.allowPrioritySupport,
    customCssAllowed: q.customCssAllowed,
    storeCommissionRate: q.storeCommissionRate,
    allowAppointments: Boolean(q.allowAppointments ?? false),
    allowOutgoingWebhooks: Boolean(q.allowOutgoingWebhooks ?? false),
    allowAiCopilot: Boolean(q.allowAiCopilot ?? false),
  };
}

export type PlanWithRelations = Prisma.SubscriptionPlanGetPayload<{
  include: { prices: true; quotas: true; _count: { select: { subscriptions: true } } };
}>;

export function formatAdminPlan(p: PlanWithRelations): AdminSubscriptionPlanItem {
  return {
    id: p.id,
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    badgeAr: p.badgeAr,
    badgeEn: p.badgeEn,
    isPopular: p.isPopular,
    featuresJson: normalizeLocalizedFeaturesJson(p.featuresJson),
    isActive: p.isActive,
    sortOrder: p.sortOrder,
    prices: (p.prices ?? []).map((pr) => ({
      id: pr.id,
      currency: pr.currency,
      billingCycle: pr.billingCycle as "MONTHLY" | "YEARLY" | "LIFETIME",
      amount: pr.amount,
      originalAmount: pr.originalAmount,
      isActive: pr.isActive,
    })),
    quotas: extractQuotas(p.quotas),
    subscribersCount: p._count?.subscriptions ?? 0,
  };
}

export async function syncPlanPrices(
  tx: Prisma.TransactionClient,
  planId: string,
  prices: AdminPlanPriceItem[],
  replaceOverrides = false
) {
  for (const { currency, billingCycle, amount, originalAmount = null, isActive = true } of prices) {
    await tx.planPrice.upsert({
      where: { planId_currency_billingCycle: { planId, currency, billingCycle } },
      create: { planId, currency, billingCycle, amount, originalAmount, isActive },
      update: { amount, originalAmount, isActive },
    });
  }

  if (replaceOverrides) {
    const keepKeys = new Set(prices.map((p) => `${p.currency}:${p.billingCycle}`));
    const existing = await tx.planPrice.findMany({
      where: { planId },
      select: { id: true, currency: true, billingCycle: true },
    });
    const toRemove = existing
      .filter((row) => !keepKeys.has(`${row.currency.toUpperCase()}:${row.billingCycle.toUpperCase()}`))
      .map((row) => row.id);
    if (toRemove.length > 0) {
      await tx.planPrice.deleteMany({ where: { id: { in: toRemove } } });
    }
  }
}
