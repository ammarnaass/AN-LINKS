import { prisma } from "@/shared/db";
import { logFinancialAudit } from "@/shared/lib/financial-audit.server";
import type {
  AdminGrantSubscriptionPayload,
  AdminPatchSubscriptionPayload,
  AdminUserSubscriptionSummary,
} from "../types/admin.types";
import {
  AdminSubscriptionError,
  recomputeNonAdminSubscriptionRole,
  resolveGrantExpiresAt,
  syncSubscriptionEdgeRoleOnly,
} from "./admin-user-subscription.helper";
import { listAdminUserSubscriptions, loadUserSummaryTx } from "./admin-subscribers-list.service";
import { recordManualPaidSubscription } from "./admin-manual-payment.service";

export { AdminSubscriptionError, listAdminUserSubscriptions, recordManualPaidSubscription };

/** Grant an admin-sponsored (`ADMIN_GRANT`) paid plan tier without modifying underlying gateway billing. */
export async function grantAdminSubscription(
  targetUserId: string,
  input: AdminGrantSubscriptionPayload,
  adminId: string
): Promise<AdminUserSubscriptionSummary> {
  const reason = String(input.reason || "").trim();
  if (!reason) {
    throw new AdminSubscriptionError("سبب المنحة الإدارية مطلوب للتوثيق في سجل التدقيق", 400);
  }
  const slug = String(input.planSlug || "").trim().toLowerCase();
  if (!slug || slug === "free") {
    throw new AdminSubscriptionError("اختر باقة مدفوعة (Pro أو Business) للمنح الإداري، أو استخدم الإلغاء للرجوع للمجانية", 400);
  }

  const now = new Date();
  const expiresAt = resolveGrantExpiresAt(input.billingCycle, input.expiresAt, input.durationDays, now);

  const { username, nextRole } = await prisma.$transaction(async (tx) => {
    const [user, plan, prevGrants] = await Promise.all([
      tx.user.findUnique({ where: { id: targetUserId }, select: { id: true, username: true, isDeleted: true } }),
      tx.subscriptionPlan.findUnique({ where: { slug }, select: { id: true, slug: true } }),
      tx.adminSubscriptionGrant.findMany({
        where: { userId: targetUserId, status: "ACTIVE" },
        select: { id: true, planId: true, expiresAt: true },
      }),
    ]);
    if (!user || user.isDeleted) throw new AdminSubscriptionError("المستخدم غير موجود أو محذوف", 404);
    if (!plan) throw new AdminSubscriptionError(`الباقة غير موجودة: ${slug}`, 404);

    if (prevGrants.length > 0) {
      await tx.adminSubscriptionGrant.updateMany({
        where: { userId: targetUserId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedByAdminId: adminId, revokedAt: now, revokeReason: "REPLACED_BY_ADMIN_GRANT" },
      });
    }

    const grant = await tx.adminSubscriptionGrant.create({
      data: {
        userId: targetUserId,
        planId: plan.id,
        status: "ACTIVE",
        billingCycle: String(input.billingCycle || "CUSTOM").toUpperCase(),
        startsAt: now,
        expiresAt,
        grantedByAdminId: adminId,
        reason,
      },
    });

    const roleAfter = await recomputeNonAdminSubscriptionRole(tx, targetUserId, now);
    await logFinancialAudit(
      adminId,
      "ADMIN_GRANT_SUBSCRIPTION",
      "AdminSubscriptionGrant",
      grant.id,
      {
        userId: targetUserId,
        planSlug: plan.slug,
        billingCycle: grant.billingCycle,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        reason,
        replacedGrantIds: prevGrants.map((g) => g.id),
      },
      tx
    );
    return { username: user.username, nextRole: roleAfter };
  }, { timeout: 15000, maxWait: 5000 });

  await syncSubscriptionEdgeRoleOnly(targetUserId, nextRole);
  return loadUserSummaryTx(targetUserId, username);
}

/** Extend, toggle end-of-period cancellation, revoke admin grant, or immediately cancel a user's subscription. */
export async function updateAdminUserSubscription(
  targetUserId: string,
  patch: AdminPatchSubscriptionPayload,
  adminId: string
): Promise<AdminUserSubscriptionSummary> {
  const now = new Date();
  const reason = String(patch.reason || "").trim() || "تحديث إداري";

  const { username, nextRole } = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: targetUserId }, select: { id: true, username: true, isDeleted: true } });
    if (!user || user.isDeleted) throw new AdminSubscriptionError("المستخدم غير موجود أو محذوف", 404);

    if (patch.action === "REVOKE_GRANT") {
      const updated = await tx.adminSubscriptionGrant.updateMany({
        where: { userId: targetUserId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedByAdminId: adminId, revokedAt: now, revokeReason: reason },
      });
      if (updated.count === 0) throw new AdminSubscriptionError("لا توجد منحة إدارية نشطة لسحبها", 404);
      await logFinancialAudit(adminId, "ADMIN_REVOKE_GRANT", "User", targetUserId, { reason }, tx);
    } else if (patch.action === "CANCEL_IMMEDIATE") {
      await tx.adminSubscriptionGrant.updateMany({
        where: { userId: targetUserId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedByAdminId: adminId, revokedAt: now, revokeReason: reason },
      });
      await tx.userSubscription.updateMany({
        where: { userId: targetUserId, status: { in: ["ACTIVE", "TRIAL", "PAST_DUE"] } },
        data: { status: "CANCELED", cancelAtPeriodEnd: false, currentPeriodEnd: now, gatewaySubscriptionId: null },
      });
      await logFinancialAudit(adminId, "ADMIN_CANCEL_IMMEDIATE", "User", targetUserId, { reason }, tx);
    } else if (patch.action === "TOGGLE_CANCEL_AT_PERIOD_END") {
      const sub = await tx.userSubscription.findUnique({ where: { userId: targetUserId } });
      if (!sub) throw new AdminSubscriptionError("لا يوجد اشتراك مدفوع لجدولة إلغائه", 404);
      await tx.userSubscription.update({
        where: { userId: targetUserId },
        data: { cancelAtPeriodEnd: Boolean(patch.cancelAtPeriodEnd) },
      });
      await logFinancialAudit(adminId, "ADMIN_TOGGLE_CANCEL_AT_PERIOD_END", "UserSubscription", targetUserId, { cancelAtPeriodEnd: Boolean(patch.cancelAtPeriodEnd), reason }, tx);
    } else if (patch.action === "EXTEND") {
      const days = patch.extendDays !== undefined ? Number(patch.extendDays) : 0;
      const explicitEnd = patch.expiresAt ? new Date(patch.expiresAt) : null;
      if (!explicitEnd && (!Number.isFinite(days) || days < 1 || days > 3650)) {
        throw new AdminSubscriptionError("حدد عدد أيام صحيح للتمديد أو تاريخ انتهاء جديد", 400);
      }

      const activeGrant = await tx.adminSubscriptionGrant.findFirst({
        where: { userId: targetUserId, status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        orderBy: { createdAt: "desc" },
      });

      if (activeGrant) {
        const baseEnd = activeGrant.expiresAt && activeGrant.expiresAt > now ? activeGrant.expiresAt : now;
        const nextEnd = explicitEnd ?? new Date(baseEnd.getTime() + days * 86_400_000);
        await tx.adminSubscriptionGrant.update({ where: { id: activeGrant.id }, data: { expiresAt: nextEnd } });
        await logFinancialAudit(adminId, "ADMIN_EXTEND_GRANT", "AdminSubscriptionGrant", activeGrant.id, { userId: targetUserId, nextEnd: nextEnd.toISOString(), reason }, tx);
      } else {
        const sub = await tx.userSubscription.findUnique({ where: { userId: targetUserId } });
        if (!sub) throw new AdminSubscriptionError("لا يوجد اشتراك أو منحة نشطة لتمديدها", 404);
        const baseEnd = sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
        const nextEnd = explicitEnd ?? new Date(baseEnd.getTime() + days * 86_400_000);
        await tx.userSubscription.update({
          where: { userId: targetUserId },
          data: { status: "ACTIVE", currentPeriodEnd: nextEnd, cancelAtPeriodEnd: false },
        });
        await logFinancialAudit(adminId, "ADMIN_EXTEND_SUBSCRIPTION", "UserSubscription", targetUserId, { nextEnd: nextEnd.toISOString(), reason }, tx);
      }
    } else {
      throw new AdminSubscriptionError("إجراء غير معروف", 400);
    }

    const roleAfter = await recomputeNonAdminSubscriptionRole(tx, targetUserId, now);
    return { username: user.username, nextRole: roleAfter };
  }, { timeout: 15000, maxWait: 5000 });

  await syncSubscriptionEdgeRoleOnly(targetUserId, nextRole);
  return loadUserSummaryTx(targetUserId, username);
}
