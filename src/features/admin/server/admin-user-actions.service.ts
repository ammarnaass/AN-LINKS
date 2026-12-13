import { prisma } from "@/shared/db";
import { anonymizeDeletedAccountTx } from "./account-anonymization.helper";

async function syncEdgeAuthState(
  userId: string,
  state: { isDeleted?: boolean; isSuspended?: boolean; role?: string; minIatMs?: number },
  revokeSessions = false
) {
  if (revokeSessions && typeof prisma.userSession?.updateMany === "function") {
    await Promise.resolve(
      prisma.userSession.updateMany({ where: { userId, isActive: true }, data: { isActive: false } })
    ).catch(() => {});
  }
  const { markUserAuthStateInEdge } = await import("@/shared/server");
  await Promise.resolve(markUserAuthStateInEdge(userId, state)).catch(() => {});
}

export async function executeAccountDeletion(targetUserId: string, currentAdminId: string) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل حذف حسابه الشخصي" };
  }
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, username: true, isDeleted: true },
  });
  if (!user || user.isDeleted) return { ok: false, status: 404, error: "المستخدم غير موجود" };

  await prisma.$transaction(async (tx) => {
    await anonymizeDeletedAccountTx(tx, targetUserId, user.email, currentAdminId);
  });
  await syncEdgeAuthState(targetUserId, { isDeleted: true, isSuspended: true, minIatMs: Date.now() }, true);
  return { ok: true, status: 200, deletedUsername: user.username };
}

export async function toggleUserSuspension(
  targetUserId: string,
  isSuspended: boolean,
  currentAdminId: string
) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل إيقاف حسابه الشخصي" };
  }
  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user || user.isDeleted) return { ok: false, status: 404, error: "المستخدم غير موجود" };

  const updated = await prisma.user.update({ where: { id: targetUserId }, data: { isSuspended } });
  await syncEdgeAuthState(
    targetUserId,
    { isSuspended, role: updated.role, minIatMs: isSuspended ? Date.now() : undefined },
    isSuspended
  );
  return { ok: true, status: 200, user: updated };
}

export async function toggleUserRole(
  targetUserId: string,
  newRole: "ADMIN" | "USER",
  currentAdminId: string
) {
  if (targetUserId === currentAdminId) {
    return { ok: false, status: 400, error: "لا يمكن للمشغّل تغيير رتبة حسابه الشخصي" };
  }
  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user || user.isDeleted) return { ok: false, status: 404, error: "المستخدم غير موجود" };

  const updated = await prisma.user.update({ where: { id: targetUserId }, data: { role: newRole } });
  await syncEdgeAuthState(targetUserId, { role: newRole, minIatMs: Date.now() }, true);
  return { ok: true, status: 200, user: updated };
}
