import type { Prisma } from "@prisma/client";
import { computeSubscriptionPeriodEnd, normalizeBillingCycle } from "@/features/subscriptions/server";
import { markUserAuthStateInEdge } from "@/shared/server";
import { AdminSubscriptionError } from "./admin-subscription.types";

export { AdminSubscriptionError, type RawGrantRow, type RawSubRow } from "./admin-subscription.types";
export { buildUserSubscriptionSummary, isGrantActiveNow } from "./admin-user-subscription-summary.helper";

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
