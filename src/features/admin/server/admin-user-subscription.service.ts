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
import { applyAdminSubscriptionPatch } from "./admin-subscription-patch.helper";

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

    await applyAdminSubscriptionPatch({ tx, targetUserId, patch, adminId, now, reason });

    const roleAfter = await recomputeNonAdminSubscriptionRole(tx, targetUserId, now);
    return { username: user.username, nextRole: roleAfter };
  }, { timeout: 15000, maxWait: 5000 });

  await syncSubscriptionEdgeRoleOnly(targetUserId, nextRole);
  return loadUserSummaryTx(targetUserId, username);
}
