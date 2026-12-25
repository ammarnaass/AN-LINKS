import { hasValidSubscriptionPeriod } from "@/shared/server";
import type { AdminUserSubscriptionSummary } from "../types/admin.types";
import type { RawGrantRow, RawSubRow } from "./admin-subscription.types";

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
