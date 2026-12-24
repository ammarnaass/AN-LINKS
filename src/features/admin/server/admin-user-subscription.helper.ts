import type { Prisma } from "@prisma/client";
import { computeSubscriptionPeriodEnd, normalizeBillingCycle } from "@/features/subscriptions/server";
import { hasValidSubscriptionPeriod, markUserAuthStateInEdge } from "@/shared/server";
import type { AdminUserSubscriptionSummary } from "../types/admin.types";

export class AdminSubscriptionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AdminSubscriptionError";
    this.status = status;
  }
}

export interface RawSubRow {
  planId: string;
  status: string;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  gatewayCode: string;
  gatewaySubscriptionId: string | null;
  plan: { id: string; slug: string; nameAr: string; nameEn: string; sortOrder: number };
}

export interface RawGrantRow {
  id: string;
  planId: string;
  status: string;
  billingCycle: string;
  expiresAt: Date | null;
  reason: string;
  plan: { id: string; slug: string; nameAr: string; nameEn: string; sortOrder: number };
}

export function isGrantActiveNow(g: RawGrantRow | null | undefined, now = new Date()): boolean {
  if (!g || String(g.status || "").toUpperCase() !== "ACTIVE") return false;
  if (!g.expiresAt) return true;
  return g.expiresAt.getTime() > now.getTime();
}

export function buildUserSubscriptionSummary(
  sub: RawSubRow | null | undefined,
  grant: RawGrantRow | null | undefined,
  freePlan: { id: string; nameAr: string; nameEn: string } | null | undefined,
  now = new Date()
): AdminUserSubscriptionSummary {
  const subActive = Boolean(sub && sub.plan.slug !== "free" && hasValidSubscriptionPeriod(sub, now));
  const grantActive = Boolean(grant && grant.plan.slug !== "free" && isGrantActiveNow(grant, now));
  const subOrder = sub?.plan.sortOrder ?? 0;
  const grantOrder = grant?.plan.sortOrder ?? 0;
  const preferGrant = grantActive && (!subActive || grantOrder >= subOrder);

  const hasGatewaySubscription = Boolean(
    sub && subActive && sub.gatewayCode !== "MANUAL_ADMIN"
  );

  if (preferGrant && grant) {
    return {
      planId: grant.plan.id,
      planSlug: grant.plan.slug,
      planNameAr: grant.plan.nameAr,
      planNameEn: grant.plan.nameEn,
      effectiveSource: "ADMIN_GRANT",
      status: "ACTIVE",
      billingCycle: grant.billingCycle,
      currency: "USD",
      amountPaid: 0,
      currentPeriodEnd: grant.expiresAt ? grant.expiresAt.toISOString() : null,
      cancelAtPeriodEnd: false,
      gatewayCode: sub?.gatewayCode ?? null,
      gatewaySubscriptionId: sub?.gatewaySubscriptionId ?? null,
      grantId: grant.id,
      grantReason: grant.reason,
      grantPlanSlug: grant.plan.slug,
      grantExpiresAt: grant.expiresAt ? grant.expiresAt.toISOString() : null,
      hasGatewaySubscription,
      gatewayPlanSlug: sub?.plan.slug ?? null,
      gatewayPeriodEnd: sub?.currentPeriodEnd?.toISOString() ?? null,
    };
  }

  if (subActive && sub) {
    const isManual = String(sub.gatewayCode || "").toUpperCase() === "MANUAL_ADMIN";
    return {
      planId: sub.plan.id,
      planSlug: sub.plan.slug,
      planNameAr: sub.plan.nameAr,
      planNameEn: sub.plan.nameEn,
      effectiveSource: isManual ? "MANUAL_ADMIN" : "GATEWAY",
      status: sub.status,
      billingCycle: sub.billingCycle,
      currency: sub.currency,
      amountPaid: sub.amountPaid,
      currentPeriodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      gatewayCode: sub.gatewayCode,
      gatewaySubscriptionId: sub.gatewaySubscriptionId,
      grantId: null,
      grantReason: null,
      grantPlanSlug: null,
      grantExpiresAt: null,
      hasGatewaySubscription,
      gatewayPlanSlug: sub.plan.slug,
      gatewayPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
    };
  }

  return {
    planId: freePlan?.id ?? "free",
    planSlug: "free",
    planNameAr: freePlan?.nameAr ?? "الباقة المجانية",
    planNameEn: freePlan?.nameEn ?? "Free",
    effectiveSource: "FREE",
    status: sub?.status || "FREE",
    billingCycle: sub?.billingCycle || "MONTHLY",
    currency: sub?.currency || "USD",
    amountPaid: 0,
    currentPeriodEnd: sub?.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
    cancelAtPeriodEnd: Boolean(sub?.cancelAtPeriodEnd),
    gatewayCode: sub?.gatewayCode ?? null,
    gatewaySubscriptionId: sub?.gatewaySubscriptionId ?? null,
    hasGatewaySubscription: false,
  };
}

export function resolveGrantExpiresAt(
  billingCycle: string,
  expiresAt?: string | null,
  durationDays?: number,
  now = new Date()
): Date | null {
  const upper = String(billingCycle || "MONTHLY").trim().toUpperCase();
  if (upper === "LIFETIME") return null;
  if (expiresAt) {
    const parsed = new Date(expiresAt);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
      throw new AdminSubscriptionError("تاريخ الانتهاء المخصص يجب أن يكون تاريخاً مستقبلياً صالحاً", 400);
    }
    return parsed;
  }
  if (upper === "CUSTOM") {
    const days = Number(durationDays);
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      throw new AdminSubscriptionError("عدد الأيام المخصص يجب أن يكون بين 1 و 3650 يوماً", 400);
    }
    const end = new Date(now);
    end.setDate(end.getDate() + Math.floor(days));
    return end;
  }
  return computeSubscriptionPeriodEnd(now, normalizeBillingCycle(upper));
}

export async function recomputeNonAdminSubscriptionRole(
  tx: Prisma.TransactionClient,
  userId: string,
  now = new Date()
): Promise<string | null> {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || user.role === "ADMIN") return user?.role ?? null;

  const [activeSub, activeGrant] = await Promise.all([
    tx.userSubscription.findFirst({
      where: {
        userId,
        status: { in: ["ACTIVE", "TRIAL"] },
        OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
        plan: { slug: { not: "free" } },
      },
      select: { id: true },
    }),
    typeof tx.adminSubscriptionGrant?.findFirst === "function"
      ? tx.adminSubscriptionGrant.findFirst({
          where: {
            userId,
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            plan: { slug: { not: "free" } },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const nextRole = activeSub || activeGrant ? "PRO" : "USER";
  if (user.role !== nextRole) {
    await tx.user.update({ where: { id: userId }, data: { role: nextRole } });
  }
  return nextRole;
}

export async function syncSubscriptionEdgeRoleOnly(userId: string, role: string | null) {
  if (!role || role === "ADMIN") return;
  await Promise.resolve(markUserAuthStateInEdge(userId, { role })).catch(() => {});
}
