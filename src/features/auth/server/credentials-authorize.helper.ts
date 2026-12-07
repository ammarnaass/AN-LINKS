import { prisma } from "@/shared/db";
import { verifyPassword } from "@/shared/lib/password";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { MAX_PASSWORD_LENGTH } from "../validators/auth.validator";
import { checkRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { getPlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { logSecurityEvent } from "@/features/settings/server/security.service";

const DUMMY_BCRYPT_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8hX9i5j5J5j5J5j5J5j5J5j5J5j5J6";

export type RawRequestLike = {
  headers?: Headers | Record<string, string | string[] | undefined>;
  ip?: string;
};

/**
 * Extracts client IP and User-Agent from a NextAuth authorize request or Next.js headers().
 */
export async function resolveRequestMeta(req?: RawRequestLike): Promise<{
  ip: string;
  userAgent: string | null;
}> {
  const normalized = new Headers();
  const rawHeaders = req?.headers;

  if (rawHeaders instanceof Headers) {
    rawHeaders.forEach((v, k) => normalized.set(k, v));
  } else if (rawHeaders && typeof rawHeaders === "object") {
    for (const [k, v] of Object.entries(rawHeaders)) {
      if (Array.isArray(v) && v[0]) normalized.set(k, v[0]);
      else if (typeof v === "string") normalized.set(k, v);
    }
  } else {
    try {
      const { headers } = await import("next/headers");
      const nextHeaders = await headers();
      nextHeaders.forEach((v, k) => normalized.set(k, v));
    } catch {
      // Outside Next.js request store (e.g. unit/integration tests)
    }
  }

  return {
    ip: getClientIp({ headers: normalized, ip: req?.ip } as unknown as Request),
    userAgent: normalized.get("user-agent"),
  };
}

/**
 * Authenticates email/password credentials with rate limiting, constant-time bcrypt check,
 * suspension enforcement, and optional 2FA verification.
 */
export async function authorizeCredentials(
  credentials: Record<string, string | undefined> | undefined,
  req?: unknown
) {
  if (!credentials?.email || !credentials?.password) {
    throw new Error("يرجى إدخال البريد الإلكتروني وكلمة المرور");
  }
  if (credentials.password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("بيانات الاعتماد غير صحيحة");
  }

  const cleanEmail = credentials.email.toLowerCase().trim();
  const { ip, userAgent } = await resolveRequestMeta(req as RawRequestLike | undefined);

  // Enforce coarse IP gate before hitting DB platform settings
  const burstIpLimit = await checkRateLimitAsync(`cred_login_ip:${ip}`, {
    maxAttempts: 40,
    windowMs: 10 * 60 * 1000,
  });
  if (!burstIpLimit.allowed) {
    throw new Error("تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة لاحقاً.");
  }

  const platformSettings = await getPlatformSettingsAsync();
  const configuredMax = Number(platformSettings.rateLimitMaxAttempts);
  const maxEmailAttempts =
    Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 10;

  const pairRateLimit = await checkRateLimitAsync(`cred_login:${ip}:${cleanEmail}`, {
    maxAttempts: maxEmailAttempts,
    windowMs: 10 * 60 * 1000,
  });
  if (!pairRateLimit.allowed) {
    throw new Error("تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة لاحقاً.");
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: { profile: true, twoFactorAuth: true },
  });

  // Perform constant-time password verification before exposing account state
  const hashToVerify = user?.passwordHash || DUMMY_BCRYPT_HASH;
  const isPasswordValid = await verifyPassword(credentials.password, hashToVerify);

  if (!user || !user.passwordHash || !isPasswordValid) {
    if (user) {
      void logSecurityEvent(
        user.id,
        "LOGIN_FAILED",
        ip,
        userAgent ?? undefined,
        { reason: "INVALID_PASSWORD" }
      ).catch(() => {});
    }
    throw new Error("بيانات الاعتماد غير صحيحة");
  }

  if (user.isDeleted) {
    throw new Error("بيانات الاعتماد غير صحيحة");
  }

  if (user.isSuspended) {
    void logSecurityEvent(
      user.id,
      "LOGIN_FAILED",
      ip,
      userAgent ?? undefined,
      { reason: "SUSPENDED" }
    ).catch(() => {});
    throw new Error("تم إيقاف هذا الحساب. يرجى التواصل مع الإدارة");
  }

  if (user.twoFactorAuth && user.twoFactorAuth.isEnabled) {
    const totpCode = credentials.totpCode;
    if (!totpCode || !totpCode.trim()) {
      throw new Error("2FA_REQUIRED");
    }
    const twoFaBudget = await checkRateLimitAsync(`cred_2fa:${ip}:${user.id}`, {
      maxAttempts: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!twoFaBudget.allowed) {
      throw new Error("تم تجاوز الحد المسموح لمحاولات التحقق الثنائي. يرجى الانتظار والمحاولة لاحقاً.");
    }
    const isTwoFactorValid = await verifyTwoFactorCodeOrBackup(user.id, totpCode);
    if (!isTwoFactorValid) {
      void logSecurityEvent(
        user.id,
        "2FA_FAILED",
        ip,
        userAgent ?? undefined,
        { method: "CREDENTIALS" }
      ).catch(() => {});
      throw new Error("رمز التحقق الثنائي غير صحيح");
    }
  }

  const rememberMe = credentials.rememberMe !== "false";
  void logSecurityEvent(
    user.id,
    "LOGIN",
    ip,
    userAgent ?? undefined,
    { method: "CREDENTIALS", rememberMe }
  ).catch(() => {});

  return {
    id: user.id,
    email: user.email,
    name: user.profile?.displayName ?? user.username,
    username: user.username,
    role: user.role,
    image: user.profile?.avatarUrl,
    rememberMe,
  };
}
