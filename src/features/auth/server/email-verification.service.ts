import crypto from "crypto";
import { prisma } from "@/shared/db";
import { sendVerificationEmail } from "@/shared/lib/mailer";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function hashVerificationToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Generates a 24-hour single-use email verification token, stores its SHA-256 hash,
 * and emails the raw token link to the user without throwing on mail failure.
 */
export async function createAndSendVerificationToken(
  email: string,
  locale?: string | null
): Promise<{ sent: boolean; error?: string }> {
  const cleanEmail = email.toLowerCase().trim();
  if (!cleanEmail) {
    return { sent: false, error: "البريد الإلكتروني غير صالح" };
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true, isSuspended: true, emailVerified: true, preferredLocale: true },
  });

  // Do not leak user existence or send tokens for suspended / already-verified accounts
  if (!user || user.isSuspended || user.emailVerified) {
    return { sent: false };
  }

  await prisma.emailVerificationToken.deleteMany({
    where: { email: cleanEmail },
  });

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

  await prisma.emailVerificationToken.create({
    data: {
      email: cleanEmail,
      token: tokenHash,
      expiresAt,
    },
  });

  const targetLocale = locale || user.preferredLocale || "ar";
  const mailResult = await sendVerificationEmail(cleanEmail, rawToken, targetLocale);
  if (!mailResult.sent) {
    console.warn("[EmailVerification] Email dispatch failed:", mailResult.error);
  }

  return {
    sent: mailResult.sent,
    ...(mailResult.error ? { error: mailResult.error } : {}),
  };
}

/**
 * Validates and atomically consumes a single-use verification token,
 * setting `User.emailVerified` to the current timestamp.
 */
export async function verifyEmailToken(
  rawToken: string
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = rawToken?.trim();
  if (!trimmed) {
    return { ok: false, error: "رمز التفعيل غير صالح أو مفقود" };
  }

  const tokenHash = hashVerificationToken(trimmed);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { token: tokenHash },
  });

  if (!record) {
    return { ok: false, error: "رابط تفعيل البريد غير صالح أو منتهي الصلاحية" };
  }

  if (record.expiresAt < new Date()) {
    await prisma.emailVerificationToken.deleteMany({ where: { id: record.id } });
    return { ok: false, error: "انتهت صلاحية رابط التفعيل. يرجى طلب رابط جديد" };
  }

  const user = await prisma.user.findUnique({
    where: { email: record.email },
    select: { id: true, isSuspended: true },
  });

  if (!user || user.isSuspended) {
    return { ok: false, error: "المستخدم غير موجود أو موقوف" };
  }

  const consumed = await prisma.$transaction(async (tx) => {
    const deleted = await tx.emailVerificationToken.deleteMany({
      where: { id: record.id },
    });
    if (deleted.count === 0) {
      return false;
    }

    await tx.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    });
    return true;
  });

  if (!consumed) {
    return { ok: false, error: "تم استخدام رابط التفعيل مسبقاً أو انتهت صلاحيته" };
  }

  return { ok: true };
}
