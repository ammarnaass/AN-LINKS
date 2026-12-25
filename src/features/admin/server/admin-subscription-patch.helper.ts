import type { Prisma } from "@prisma/client";
import { logFinancialAudit } from "@/shared/lib/financial-audit.server";
import type { AdminPatchSubscriptionPayload } from "../types/admin.types";
import { AdminSubscriptionError } from "./admin-subscription.types";

export async function applyAdminSubscriptionPatch(params: {
  tx: Prisma.TransactionClient;
  targetUserId: string;
  patch: AdminPatchSubscriptionPayload;
  adminId: string;
  now: Date;
  reason: string;
}): Promise<void> {
  const { tx, targetUserId, patch, adminId, now, reason } = params;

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
}
