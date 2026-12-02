import crypto from "crypto";
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/shared/db";
import { verifyPassword } from "@/shared/lib/password";
import { encryptSecret, decryptSecret } from "@/shared/lib/crypto";
import { logSecurityEvent } from "./security.service";

export async function getTwoFactorStatus(userId: string) {
  const record = await prisma.userTwoFactorAuth.findUnique({
    where: { userId },
    select: { isEnabled: true, verifiedAt: true },
  });
  return { isEnabled: record?.isEnabled ?? false, verifiedAt: record?.verifiedAt ?? null };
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
    "@/features/auth/server/session-revocation.service"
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

  if (user.passwordHash) {
    const validPass = await verifyPassword(passwordVerify, user.passwordHash);
    if (!validPass) throw new Error("كلمة المرور غير صحيحة");
  } else {
    const twoFa = await prisma.userTwoFactorAuth.findUnique({
      where: { userId },
      select: { isEnabled: true },
    });
    if (twoFa?.isEnabled) {
      const validTotp = await verifyTwoFactorCodeOrBackup(userId, passwordVerify);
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

export async function verifyTwoFactorCodeOrBackup(userId: string, codeOrBackup: string): Promise<boolean> {
  const record = await prisma.userTwoFactorAuth.findUnique({ where: { userId } });
  if (!record || !record.isEnabled) return false;

  const clean = codeOrBackup.trim();
  const secret = decryptSecret(record.secretEncrypted);
  const result = verifySync({ token: clean, secret });
  if (result.valid) return true;

  try {
    const normalizedInput = clean.toUpperCase();
    const compactInput = normalizedInput.replace(/[^A-Z0-9]/g, "");
    const formattedHyphen =
      compactInput.length === 8 ? `${compactInput.slice(0, 4)}-${compactInput.slice(4)}` : normalizedInput;
    const candidateHashes = new Set([
      crypto.createHash("sha256").update(normalizedInput).digest("hex"),
      crypto.createHash("sha256").update(formattedHyphen).digest("hex"),
    ]);

    return await prisma.$transaction(async (tx) => {
      const freshRecord = await tx.userTwoFactorAuth.findUnique({ where: { userId } });
      if (!freshRecord || !freshRecord.isEnabled) return false;
      const rawCodes = decryptSecret(freshRecord.backupCodesEncrypted);
      const codesList: Array<{ code?: string; codeHash?: string; used: boolean; usedAt?: string }> =
        JSON.parse(rawCodes);
      const matchedIndex = codesList.findIndex(
        (item) =>
          !item.used &&
          ((typeof item.codeHash === "string" && candidateHashes.has(item.codeHash)) ||
            (typeof item.code === "string" &&
              (item.code.toUpperCase() === normalizedInput ||
                item.code.toUpperCase() === formattedHyphen)))
      );
      if (matchedIndex === -1) return false;

      codesList[matchedIndex].used = true;
      codesList[matchedIndex].usedAt = new Date().toISOString();
      const cas = await tx.userTwoFactorAuth.updateMany({
        where: { userId, backupCodesEncrypted: freshRecord.backupCodesEncrypted },
        data: { backupCodesEncrypted: encryptSecret(JSON.stringify(codesList)) },
      });
      return cas.count === 1;
    });
  } catch {
    return false;
  }
}
