import crypto from "crypto";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/shared/db";
import { hashPassword, verifyPassword } from "@/shared/lib/password";
import {
  AUTH_LONG_SESSION_SECONDS,
  AUTH_SHORT_SESSION_SECONDS,
  OAUTH_2FA_COOKIE,
  isSecureCookieEnvironment,
} from "./auth-constants";
import { recordSession } from "./session.service";
import { provisionOAuthUser } from "./oauth-provision.service";
import { verifyOAuth2faProof } from "./oauth-2fa.service";
import { resolveAuthSecret } from "./auth-secret";
import { markSessionRevokedInEdge, markUserAuthStateInEdge } from "./session-revocation.service";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { MAX_PASSWORD_LENGTH } from "../validators/auth.validator";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limiter";
import { getPlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { logSecurityEvent } from "@/features/settings/server/security.service";
import { createDynamicAuthOptions } from "./dynamic-auth";

export { hashPassword, verifyPassword };

const OAUTH_PROVIDER_KEYS = new Set(["google", "facebook", "apple"]);
const DUMMY_BCRYPT_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8hX9i5j5J5j5J5j5J5j5J5j5J5j5J6";

type RawRequestLike = {
  headers?: Headers | Record<string, string | string[] | undefined>;
  ip?: string;
};

async function resolveRequestMeta(req?: RawRequestLike): Promise<{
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

const isHttpsOrigin = isSecureCookieEnvironment();

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: AUTH_LONG_SESSION_SECONDS,
  },
  pages: {
    signIn: "/login",
  },
  useSecureCookies: isHttpsOrigin,
  ...(isHttpsOrigin
    ? {
        cookies: {
          pkceCodeVerifier: {
            name: "__Secure-next-auth.pkce.code_verifier",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
            },
          },
          state: {
            name: "__Secure-next-auth.state",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
            },
          },
        },
      }
    : {}),
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "البريد الإلكتروني", type: "email" },
        password: { label: "كلمة المرور", type: "password" },
        totpCode: { label: "رمز التحقق الثنائي", type: "text" },
        rememberMe: { label: "تذكرني", type: "text" },
      },
      async authorize(credentials, req) {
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
          const totpCode = (credentials as Record<string, string>).totpCode;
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

        const rememberMe = (credentials as Record<string, string | undefined>).rememberMe !== "false";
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
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider)) {
        const rawVerified = (profile as { email_verified?: boolean | string } | undefined)
          ?.email_verified;
        if (rawVerified === false || rawVerified === "false") {
          return false;
        }
        const emailVerified = rawVerified === true || rawVerified === "true";
        const provisioned = await provisionOAuthUser(
          user.email,
          user.name,
          user.image,
          undefined,
          {
            emailVerified,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          }
        );
        if (!provisioned) return false;
        (user as unknown as { provisioned?: typeof provisioned }).provisioned = provisioned;
      }
      return true;
    },
    async jwt({ token, user, account, profile }) {
      const isInitialSignIn = Boolean(user);
      const { ip, userAgent } = isInitialSignIn
        ? await resolveRequestMeta()
        : { ip: null, userAgent: null };

      if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider)) {
        if (!user?.email) {
          return { revoked: true };
        }
        const rawVerified = (profile as { email_verified?: boolean | string } | undefined)
          ?.email_verified;
        const emailVerified = rawVerified === true || rawVerified === "true";
        const cached = (user as unknown as { provisioned?: Awaited<ReturnType<typeof provisionOAuthUser>> })
          .provisioned;
        const provisioned =
          cached ||
          (await provisionOAuthUser(user.email, user.name, user.image, undefined, {
            emailVerified,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          }));
        if (!provisioned) {
          return { revoked: true };
        }
        token.id = provisioned.id;
        token.username = provisioned.username;
        token.role = provisioned.role;
        token.name = provisioned.name;
        token.picture = provisioned.image;
        token.sessionToken = crypto.randomUUID();
        token.revoked = false;
        token.loginAtMs = Date.now();
        token.rememberExpiresAt = Math.floor(Date.now() / 1000) + AUTH_LONG_SESSION_SECONDS;

        try {
          const twoFa = await prisma.userTwoFactorAuth?.findUnique?.({
            where: { userId: provisioned.id },
            select: { isEnabled: true },
          });
          token.requires2fa = Boolean(twoFa?.isEnabled);
        } catch {
          return { revoked: true };
        }

        let oauthSessionSaved = true;
        await recordSession(
          provisioned.id,
          token.sessionToken as string,
          ip,
          userAgent,
          AUTH_LONG_SESSION_SECONDS
        ).catch((err) => {
          oauthSessionSaved = false;
          console.error("OAuth session recording error:", err);
        });
        if (!oauthSessionSaved) {
          return { revoked: true };
        }

        await markUserAuthStateInEdge(provisioned.id, {
          isSuspended: false,
          role: provisioned.role,
        }).catch(() => {});

        if (!token.requires2fa) {
          void logSecurityEvent(
            provisioned.id,
            "LOGIN",
            ip ?? undefined,
            userAgent ?? undefined,
            { method: account.provider.toUpperCase() }
          ).catch(() => {});
        }
      } else if (user) {
        const rememberMe = (user as unknown as { rememberMe?: boolean }).rememberMe !== false;
        const ttlSeconds = rememberMe ? AUTH_LONG_SESSION_SECONDS : AUTH_SHORT_SESSION_SECONDS;

        token.id = user.id;
        token.username = (user as unknown as { username: string }).username;
        token.role = (user as unknown as { role: string }).role;
        token.email = user.email ?? null;
        token.name = user.name ?? null;
        token.picture = (user as unknown as { image?: string }).image || null;
        token.sessionToken = crypto.randomUUID();
        token.requires2fa = false;
        token.revoked = false;
        token.loginAtMs = Date.now();
        token.rememberExpiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

        let credSessionSaved = true;
        await recordSession(
          user.id,
          token.sessionToken as string,
          ip,
          userAgent,
          ttlSeconds
        ).catch((err) => {
          credSessionSaved = false;
          console.error("Session recording error in jwt callback:", err);
        });
        if (!credSessionSaved) {
          return { revoked: true };
        }

        await markUserAuthStateInEdge(user.id, {
          isSuspended: false,
          role: token.role as string,
        }).catch(() => {});
      }

      if (
        typeof token.rememberExpiresAt === "number" &&
        Math.floor(Date.now() / 1000) > token.rememberExpiresAt
      ) {
        return { revoked: true };
      }

      // Always sync latest role, username, profile avatar, and account status in one query (fail-closed)
      if (token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: {
              role: true,
              username: true,
              email: true,
              isSuspended: true,
              profile: { select: { avatarUrl: true, displayName: true } },
            },
          });
          if (!dbUser || dbUser.isSuspended) {
            if (dbUser?.isSuspended) {
              await markUserAuthStateInEdge(token.id as string, {
                isSuspended: true,
              }).catch(() => {});
            }
            return { revoked: true };
          }
          token.role = dbUser.role;
          if (dbUser.email) token.email = dbUser.email;
          if (dbUser.username) token.username = dbUser.username;
          if (dbUser.profile) {
            token.picture = dbUser.profile.avatarUrl || null;
            if (dbUser.profile.displayName) token.name = dbUser.profile.displayName;
          }
        } catch {
          return { revoked: true };
        }
      }

      if (!token.sessionToken) {
        return { revoked: true };
      }

      try {
        const dbSession = await prisma.userSession.findUnique({
          where: { sessionToken: token.sessionToken as string },
          select: { isActive: true, expiresAt: true },
        });
        const isExpired = dbSession?.expiresAt ? dbSession.expiresAt < new Date() : false;
        if (!isInitialSignIn && (!dbSession || !dbSession.isActive || isExpired)) {
          return { revoked: true };
        }
        if (dbSession && (!dbSession.isActive || isExpired)) {
          return { revoked: true };
        }
      } catch {
        return { revoked: true };
      }

      return token;
    },
    async session({ session, token }) {
      if (!token?.id || token.revoked) {
        return { expires: session.expires } as typeof session;
      }
      if (token.requires2fa) {
        let proof: string | undefined;
        try {
          const { cookies } = await import("next/headers");
          proof = (await cookies()).get(OAUTH_2FA_COOKIE)?.value;
        } catch {
          proof = undefined;
        }
        if (!verifyOAuth2faProof(proof, String(token.id), String(token.sessionToken || ""))) {
          return { expires: session.expires } as typeof session;
        }
      }
      if (session.user && token.id) {
        (session.user as unknown as { id: string }).id = token.id as string;
        (session.user as unknown as { username: string }).username = token.username as string;
        const role = (token.role as string) || "USER";
        (session.user as unknown as { role: string }).role = role;
        (session.user as unknown as { requires2fa?: boolean }).requires2fa = Boolean(token.requires2fa);
        if (token.email) {
          session.user.email = token.email as string;
        }
        if (token.picture) {
          session.user.image = token.picture as string;
        } else {
          delete session.user.image;
        }
        if (token.name) {
          session.user.name = token.name as string;
        }
      }
      return session;
    },
  },
  events: {
    async signOut({ token }) {
      const sessionToken = typeof token?.sessionToken === "string" ? token.sessionToken : null;
      const userId = typeof token?.id === "string" ? token.id : null;
      if (sessionToken) {
        await prisma.userSession
          ?.updateMany?.({
            where: { sessionToken, isActive: true },
            data: { isActive: false },
          })
          .catch(() => {});
        await markSessionRevokedInEdge(sessionToken).catch(() => {});
      }
      if (userId) {
        await logSecurityEvent(userId, "LOGOUT", undefined, undefined, {
          reason: "USER_SIGN_OUT",
        }).catch(() => {});
      }
    },
  },
  secret: resolveAuthSecret() || undefined,
};

export const buildDynamicAuthOptions = createDynamicAuthOptions(authOptions);

