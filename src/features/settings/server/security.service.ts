import { prisma } from "@/shared/db";
import { hashPassword, verifyPassword } from "@/shared/lib/password";
import { logSecurityEvent } from "@/shared/server";
import { validatePasswordChange } from "../validators/settings.validator";

export { logSecurityEvent };

export async function changePassword(
  userId: string,
  currentPass: string,
  newPass: string,
  confirmPass: string,
  ipAddress?: string,
  userAgent?: string,
  currentSessionToken?: string
) {
  const validation = validatePasswordChange(currentPass, newPass, confirmPass);
  if (!validation.valid) {
    throw new Error(validation.error || "بيانات تغيير كلمة المرور غير صالحة");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });

  if (!user || !user.passwordHash) {
    throw new Error("المستخدم غير موجود أو لا يملك كلمة مرور مسجلة");
  }

  const isValid = await verifyPassword(currentPass, user.passwordHash);
  if (!isValid) {
    await logSecurityEvent(userId, "PASSWORD_CHANGE_FAILED", ipAddress, userAgent);
    throw new Error("كلمة المرور الحالية غير صحيحة");
  }

  const newHash = await hashPassword(newPass);

  const otherSessions = currentSessionToken
    ? await prisma.userSession?.findMany?.({
        where: { userId, isActive: true, sessionToken: { not: currentSessionToken } },
        select: { sessionToken: true },
      })
    : undefined;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    }),
    prisma.userSession.updateMany({
      where: {
        userId,
        isActive: true,
        ...(currentSessionToken ? { sessionToken: { not: currentSessionToken } } : {}),
      },
      data: { isActive: false },
    }),
  ]);

  const { markSessionRevokedInEdge, markUserAuthStateInEdge } = await import(
    "@/shared/server"
  );
  if (currentSessionToken) {
    if (Array.isArray(otherSessions) && otherSessions.length > 0) {
      await Promise.all(
        otherSessions.map((s) => markSessionRevokedInEdge(s.sessionToken).catch(() => {}))
      );
    }
  } else {
    await markUserAuthStateInEdge(userId, { minIatMs: Date.now() }).catch(() => {});
  }

  await logSecurityEvent(userId, "PASSWORD_CHANGE", ipAddress, userAgent);
  return { success: true, message: "تم تحديث كلمة المرور بنجاح" };
}

export async function getSecurityAuditLogs(userId: string, limit = 15) {
  return prisma.securityAuditLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      eventType: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      details: true,
    },
  });
}
