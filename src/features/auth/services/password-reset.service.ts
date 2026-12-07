import crypto from "crypto";
import { prisma } from "@/shared/db";
import { hashPassword } from "@/shared/lib/password";
import { MAX_PASSWORD_LENGTH } from "../validators/auth.validator";
import { markUserAuthStateInEdge } from "../server/session-revocation.service";
import { sendPasswordResetEmail } from "@/shared/lib/mailer";

export interface PasswordResetResult {
  ok: boolean;
  error?: string;
  token?: string;
}

const TIMING_FLOOR_MS = 150;

function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

async function enforceTimingFloor(startedAtMs: number): Promise<void> {
  if (process.env.NODE_ENV === "test") return;
  const remaining = TIMING_FLOOR_MS - (Date.now() - startedAtMs);
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

/**
 * Creates a secure time-limited password reset token for a registered user.
 */
export async function createPasswordResetToken(
  email: string,
  locale?: string | null
): Promise<PasswordResetResult> {
  const startedAtMs = Date.now();
  const cleanEmail = email.toLowerCase().trim();
  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });

  // Do not leak user existence, suspension, or allow unverified passwordless account takeover
  if (!user || user.isSuspended || (!user.passwordHash && !user.emailVerified)) {
    await enforceTimingFloor(startedAtMs);
    return { ok: true };
  }

  // Delete any existing reset tokens for this email
  await prisma.passwordResetToken.deleteMany({
    where: { email: cleanEmail },
  });

  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.passwordResetToken.create({
    data: {
      email: cleanEmail,
      token: tokenHash,
      expiresAt,
    },
  });

  const targetLocale = locale || (user as { preferredLocale?: string | null }).preferredLocale || "ar";
  const mailResult = await sendPasswordResetEmail(cleanEmail, token, targetLocale);
  if (!mailResult.sent) {
    console.warn("[PasswordReset] Email dispatch failed:", mailResult.error);
    await prisma.passwordResetToken.deleteMany({
      where: { token: tokenHash },
    });
    return { ok: false, error: "EMAIL_DELIVERY_FAILED" };
  }

  await enforceTimingFloor(startedAtMs);
  return { ok: true, token };
}

/**
 * Verifies a reset token and updates the user's password.
 */
export async function verifyAndResetPassword(
  token: string,
  newPassword: string
): Promise<PasswordResetResult> {
  if (!token?.trim()) {
    return { ok: false, error: "رمز الاستعادة غير صالح أو مفقود" };
  }

  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: "يجب ألا تقل كلمة المرور عن 8 أحرف" };
  }

  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: `يجب ألا تتجاوز كلمة المرور ${MAX_PASSWORD_LENGTH} حرفاً` };
  }

  const trimmed = token.trim();
  const tokenHash = hashResetToken(trimmed);
  const resetRecord = await prisma.passwordResetToken.findFirst({
    where: {
      token: tokenHash,
    },
  });

  if (!resetRecord) {
    return { ok: false, error: "رابط استعادة كلمة المرور غير صالح أو منتهي الصلاحية" };
  }

  if (resetRecord.expiresAt < new Date()) {
    await prisma.passwordResetToken.deleteMany({ where: { id: resetRecord.id } });
    return { ok: false, error: "انتهت صلاحية هذا الرابط. يرجى طلب رابط جديد" };
  }

  const user = await prisma.user.findUnique({
    where: { email: resetRecord.email },
  });

  if (!user || user.isSuspended) {
    return { ok: false, error: "المستخدم غير موجود أو موقوف" };
  }

  const newHash = await hashPassword(newPassword);

  const consumed = await prisma.$transaction(async (tx) => {
    const deleted = await tx.passwordResetToken.deleteMany({
      where: { id: resetRecord.id },
    });
    if (deleted.count === 0) {
      return false;
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        emailVerified: user.emailVerified ?? new Date(),
      },
    });
    await tx.userSession.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    });
    await tx.securityAuditLog.create({
      data: {
        userId: user.id,
        eventType: "PASSWORD_CHANGE",
        details: { method: "RESET_TOKEN" },
      },
    });
    return true;
  });

  if (!consumed) {
    return { ok: false, error: "تم استخدام رابط الاستعادة مسبقاً أو انتهت صلاحيته" };
  }

  await markUserAuthStateInEdge(user.id, {
    minIatMs: Date.now(),
  }).catch(() => {});

  return { ok: true };
}
