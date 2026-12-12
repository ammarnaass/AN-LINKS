import crypto from "crypto";
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/shared/db";
import { verifyPassword } from "@/shared/lib/password";
import { encryptSecret, decryptSecret } from "@/shared/lib/crypto";
import { logSecurityEvent, verifyTwoFactorCodeOrBackup } from "@/shared/server";

export { verifyTwoFactorCodeOrBackup };

export async function getTwoFactorStatus(userId: string) {
  const [record, user] = await Promise.all([
    prisma.userTwoFactorAuth.findUnique({
      where: { userId },
      select: { isEnabled: true, verifiedAt: true },
    }),
    prisma.user?.findUnique?.({
      where: { id: userId },
      select: { passwordHash: true },
    }),
  ]);
  return {
    isEnabled: record?.isEnabled ?? false,
    verifiedAt: record?.verifiedAt ?? null,
    hasPassword: Boolean(user?.passwordHash),
  };
}

export async function setupTwoFactor(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true },
  });
  if (!user) throw new Error("المستخدم غير موجود");

  const existingTwoFa = await prisma.userTwoFactorAuth.findUnique({
    where: { userId },
    select: { isEnabled: true },
  });
  if (existingTwoFa?.isEnabled) {
    throw new Error("المصادقة الثنائية مفعّلة بالفعل. يجب تعطيلها أولاً قبل إعادة الإعداد");
  }

  const secret = generateSecret();
  const backupCodes = Array.from({ length: 8 }, () =>
    crypto.randomBytes(4).toString("hex").toUpperCase().replace(/(\w{4})(\w{4})/, "$1-$2")
  );

  const secretEncrypted = encryptSecret(secret);
  const hashCode = (code: string) =>
    crypto.createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
  const backupPayload = JSON.stringify(
    backupCodes.map((code) => ({ codeHash: hashCode(code), used: false }))
  );
  const backupCodesEncrypted = encryptSecret(backupPayload);

  await prisma.userTwoFactorAuth.upsert({
    where: { userId },
    create: { userId, secretEncrypted, backupCodesEncrypted, isEnabled: false },
    update: { secretEncrypted, backupCodesEncrypted, isEnabled: false, verifiedAt: null },
  });

  const otpauth = generateURI({ label: user.username, issuer: "AN LINKS", secret });
  const qrCodeDataUrl = await QRCode.toDataURL(otpauth, { margin: 2, width: 256 });

  return { secret, qrCodeDataUrl, backupCodes };
}

export async function verifyAndEnableTwoFactor(
  userId: string,
  token: string,
  ip?: string,
  ua?: string,
  currentSessionToken?: string
) {
  const record = await prisma.userTwoFactorAuth.findUnique({ where: { userId } });
  if (!record) throw new Error("لم يتم بدء إعداد المصادقة الثنائية");

  const secret = decryptSecret(record.secretEncrypted);
  const result = verifySync({ token: token.trim(), secret });
  if (!result.valid) throw new Error("رمز التحقق غير صحيح أو منتهي الصلاحية");

  await prisma.userTwoFactorAuth.update({
    where: { userId },
    data: { isEnabled: true, verifiedAt: new Date() },
  });

  const sessionsToRevoke = currentSessionToken
    ? await prisma.userSession?.findMany?.({
      where: { userId, isActive: true, sessionToken: { not: currentSessionToken } },
      select: { sessionToken: true },
    })
    : undefined;

  await prisma.userSession?.updateMany?.({
    where: {
      userId,
      isActive: true,
      ...(currentSessionToken ? { sessionToken: { not: currentSessionToken } } : {}),
    },
    data: { isActive: false },
  }).catch(() => { });

  const { markSessionRevokedInEdge, markUserAuthStateInEdge } = await import(
    "@/shared/server"
  );
  if (currentSessionToken) {
    if (Array.isArray(sessionsToRevoke) && sessionsToRevoke.length > 0) {
      await Promise.all(
        sessionsToRevoke.map((s) => markSessionRevokedInEdge(s.sessionToken).catch(() => { }))
      );
    }
  } else {
    await markUserAuthStateInEdge(userId, { minIatMs: Date.now() }).catch(() => { });
  }

  await logSecurityEvent(userId, "2FA_ENABLE", ip, ua);
  return { success: true, message: "تم تفعيل المصادقة الثنائية بنجاح" };
}

export async function disableTwoFactor(
  userId: string,
  passwordVerify: string,
  ip?: string,
  ua?: string
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user) throw new Error("المستخدم غير مسجل");

  const trimmedVerify = typeof passwordVerify === "string" ? passwordVerify.trim() : "";

  if (user.passwordHash) {
    if (!trimmedVerify) throw new Error("كلمة المرور مطلوبة للتعطيل");
    const validPass = await verifyPassword(passwordVerify, user.passwordHash);
    if (!validPass) throw new Error("كلمة المرور غير صحيحة");
  } else {
    if (!trimmedVerify) throw new Error("رمز التحقق الثنائي مطلوب للتعطيل");
    const twoFa = await prisma.userTwoFactorAuth.findUnique({
      where: { userId },
      select: { isEnabled: true },
    });
    if (twoFa?.isEnabled) {
      const validTotp = await verifyTwoFactorCodeOrBackup(userId, trimmedVerify);
      if (!validTotp) throw new Error("رمز التحقق الثنائي غير صحيح لحساب الدخول الاجتماعي");
    }
  }

  await prisma.userTwoFactorAuth.update({
    where: { userId },
    data: { isEnabled: false, verifiedAt: null },
  });

  await logSecurityEvent(userId, "2FA_DISABLE", ip, ua);
  return { success: true, message: "تم تعطيل المصادقة الثنائية" };
}
