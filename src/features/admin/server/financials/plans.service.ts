import { prisma } from "@/shared/db";
import { Prisma } from "@prisma/client";
import { normalizeLocalizedFeaturesJson } from "@/shared/types/subscription.types";
import { invalidateSubscriptionPlansCache } from "@/features/subscriptions/server";
import type {
  AdminSubscriptionPlanItem,
  AdminPlanQuotaConfig,
  UpsertPlanInput,
  UpsertQuotaInput,
} from "../../types/admin.types";
import { logFinancialAudit } from "./audit.service";
import {
  PlanMutationError,
  PROTECTED_PLAN_SLUGS,
  validatePlanQuotasPayload,
  validateUpsertPlanInput,
} from "./plan-validation.helper";
import {
  buildQuotaCreate,
  buildQuotaUpdate,
  extractQuotas,
  formatAdminPlan,
  syncPlanPrices,
  type PlanWithRelations,
} from "./plan-mapper.helper";

export { PlanMutationError, formatAdminPlan };

export async function getAdminPlans(): Promise<AdminSubscriptionPlanItem[]> {
  const plans = await prisma.subscriptionPlan.findMany({
    include: { prices: { orderBy: { amount: "asc" } }, quotas: true, _count: { select: { subscriptions: true } } },
    orderBy: { sortOrder: "asc" },
  });
  return plans.map(formatAdminPlan);
}

export async function upsertAdminPlan(
  input: UpsertPlanInput,
  adminId: string
): Promise<AdminSubscriptionPlanItem> {
  const { slug, prices } = validateUpsertPlanInput(input);

  const featuresPayload =
    input.featuresJson !== undefined
      ? (normalizeLocalizedFeaturesJson(input.featuresJson) as unknown as Prisma.InputJsonValue)
      : undefined;

  const saved = await prisma.$transaction(async (tx) => {
    const data: Prisma.SubscriptionPlanUpdateInput = {
      slug,
      nameAr: input.nameAr.trim(),
      nameEn: input.nameEn.trim(),
      descriptionAr: input.descriptionAr?.trim() || null,
      descriptionEn: input.descriptionEn?.trim() || null,
      badgeAr: input.badgeAr?.trim() || null,
      badgeEn: input.badgeEn?.trim() || null,
      ...(input.isPopular !== undefined && { isPopular: Boolean(input.isPopular) }),
      ...(featuresPayload !== undefined && { featuresJson: featuresPayload }),
      ...(input.isActive !== undefined && { isActive: Boolean(input.isActive) }),
      ...(input.sortOrder !== undefined && { sortOrder: Number(input.sortOrder) }),
    };

    let plan: Awaited<ReturnType<typeof tx.subscriptionPlan.update>> | null = null;
    if (input.id) {
      try {
        plan = await tx.subscriptionPlan.update({ where: { id: input.id }, data });
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === "P2025") {
          throw new PlanMutationError("الباقة المطلوب تعديلها غير موجودة", 404);
        }
        throw err;
      }
    }

    if (!plan) {
      const existing = await tx.subscriptionPlan.findUnique({ where: { slug } });
      plan = existing
        ? await tx.subscriptionPlan.update({ where: { id: existing.id }, data })
        : await tx.subscriptionPlan.create({
            data: {
              slug,
              nameAr: input.nameAr.trim(),
              nameEn: input.nameEn.trim(),
              descriptionAr: input.descriptionAr?.trim() || null,
              descriptionEn: input.descriptionEn?.trim() || null,
              badgeAr: input.badgeAr?.trim() || null,
              badgeEn: input.badgeEn?.trim() || null,
              isPopular: Boolean(input.isPopular ?? false),
              ...(featuresPayload !== undefined && { featuresJson: featuresPayload }),
              isActive: input.isActive ?? true,
              sortOrder: input.sortOrder ?? 0,
            },
          });
    }

    if (input.quotas) {
      await tx.planQuota.upsert({
        where: { planId: plan.id },
        create: buildQuotaCreate(plan.id, input.quotas),
        update: buildQuotaUpdate(input.quotas),
      });
    }

    if (prices !== undefined && (prices.length > 0 || input.replacePriceOverrides)) {
      await syncPlanPrices(tx, plan.id, prices, Boolean(input.replacePriceOverrides));
    }

    await logFinancialAudit(
      adminId,
      input.id ? "UPDATE_PLAN" : "CREATE_PLAN",
      "SubscriptionPlan",
      plan.id,
      { slug: plan.slug, nameAr: plan.nameAr },
      tx
    );

    const reloaded = await tx.subscriptionPlan.findUnique({
      where: { id: plan.id },
      include: { prices: { orderBy: { amount: "asc" } }, quotas: true, _count: { select: { subscriptions: true } } },
    });
    return (reloaded ?? {
      ...plan,
      prices: [],
      quotas: null,
      _count: { subscriptions: 0 },
    }) as PlanWithRelations;
  }, { timeout: 15000, maxWait: 5000 });

  invalidateSubscriptionPlansCache();
  return formatAdminPlan(saved);
}

export async function deleteAdminPlan(id: string, adminId: string) {
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id },
    include: { _count: { select: { subscriptions: true, adminGrants: true } } },
  });
  if (!plan) throw new PlanMutationError("الباقة غير موجودة", 404);

  const grantsCount = (plan._count as { adminGrants?: number }).adminGrants ?? 0;
  if (plan._count.subscriptions > 0 || grantsCount > 0) {
    await prisma.subscriptionPlan.update({ where: { id }, data: { isActive: false } });
    await logFinancialAudit(adminId, "DEACTIVATE_PLAN", "SubscriptionPlan", id, {
      reason: "Has active subscribers",
      slug: plan.slug,
      subscriptionsCount: plan._count.subscriptions,
    });
    invalidateSubscriptionPlansCache();
    return { deleted: false, deactivated: true, message: "تم تعطيل الباقة بدلاً من الحذف لوجود مشتركين أو منح مرتبطة بها" };
  }

  if (PROTECTED_PLAN_SLUGS.has(plan.slug)) {
    throw new PlanMutationError(`لا يمكن حذف الباقة الرسمية للمنصة (${plan.slug})`, 400);
  }

  await prisma.subscriptionPlan.delete({ where: { id } });
  await logFinancialAudit(adminId, "DELETE_PLAN", "SubscriptionPlan", id, { slug: plan.slug });
  invalidateSubscriptionPlansCache();
  return { deleted: true, deactivated: false, message: "تم حذف الباقة بنجاح" };
}

export async function updateAdminPlanQuotas(
  planId: string,
  quotas: Partial<AdminPlanQuotaConfig> | UpsertQuotaInput,
  adminId: string
): Promise<AdminPlanQuotaConfig> {
  validatePlanQuotasPayload(quotas);
  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  if (!plan) throw new PlanMutationError("الباقة غير موجودة", 404);

  const updated = await prisma.planQuota.upsert({
    where: { planId },
    create: buildQuotaCreate(planId, quotas),
    update: buildQuotaUpdate(quotas),
  });

  await logFinancialAudit(adminId, "UPDATE_QUOTAS", "PlanQuota", planId, quotas);
  invalidateSubscriptionPlansCache();
  return extractQuotas(updated);
}
