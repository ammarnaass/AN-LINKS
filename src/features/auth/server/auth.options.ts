import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import AppleProvider from "next-auth/providers/apple";
import { prisma } from "@/shared/db";
import { recordSession } from "./session.service";
import { provisionOAuthUser } from "./oauth-provision.service";
import { verifyOAuth2faProof, OAUTH_2FA_COOKIE } from "./oauth-2fa.service";
import { resolveAuthSecret } from "./auth-secret";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { checkRateLimitAsync } from "@/lib/rate-limiter";
import { getPlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { createDynamicAuthOptions } from "./dynamic-auth";

const OAUTH_PROVIDER_KEYS = new Set(["google", "facebook", "apple"]);

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
        GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
      ]
      : []),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "البريد الإلكتروني", type: "email" },
        password: { label: "كلمة المرور", type: "password" },
        totpCode: { label: "رمز التحقق الثنائي", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("يرجى إدخال البريد الإلكتروني وكلمة المرور");
        }

        const cleanEmail = credentials.email.toLowerCase().trim();
        const platformSettings = await getPlatformSettingsAsync();
        const configuredMax = Number(platformSettings.rateLimitMaxAttempts);
        const rl = await checkRateLimitAsync(`cred_login:${cleanEmail}`, {
          maxAttempts: Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 10,
          windowMs: 10 * 60 * 1000,
        });
        if (!rl.allowed) {
          throw new Error("تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة لاحقاً.");
        }

        const user = await prisma.user.findUnique({
          where: { email: cleanEmail },
          include: { profile: true, twoFactorAuth: true },
        });

        if (!user || !user.passwordHash) {
          throw new Error("بيانات الاعتماد غير صحيحة");
        }

        if (user.isSuspended) {
          throw new Error("تم إيقاف هذا الحساب. يرجى التواصل مع الإدارة");
        }

        const isPasswordValid = await verifyPassword(credentials.password, user.passwordHash);
        if (!isPasswordValid) {
          throw new Error("بيانات الاعتماد غير صحيحة");
        }

        if (user.twoFactorAuth && user.twoFactorAuth.isEnabled) {
          const totpCode = (credentials as Record<string, string>).totpCode;
          if (!totpCode || !totpCode.trim()) {
            throw new Error("2FA_REQUIRED");
          }
          const isTwoFactorValid = await verifyTwoFactorCodeOrBackup(user.id, totpCode);
          if (!isTwoFactorValid) {
            throw new Error("رمز التحقق الثنائي غير صحيح");
          }
        }

        return {
          id: user.id,
          email: user.email,
          name: user.profile?.displayName ?? user.username,
          username: user.username,
          role: user.role,
          image: user.profile?.avatarUrl,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider)) {
        const emailVerified = (profile as { email_verified?: boolean | string } | undefined)?.email_verified;
        if (emailVerified === false || emailVerified === "false") {
          return false;
        }
        const provisioned = await provisionOAuthUser(user.email, user.name, user.image);
        if (!provisioned) return false;
        (user as unknown as { provisioned?: typeof provisioned }).provisioned = provisioned;
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider) && user?.email) {
        const cached = (user as unknown as { provisioned?: Awaited<ReturnType<typeof provisionOAuthUser>> }).provisioned;
        const provisioned = cached || (await provisionOAuthUser(user.email, user.name, user.image));
        if (provisioned) {
          token.id = provisioned.id;
          token.username = provisioned.username;
          token.role = provisioned.role;
          token.name = provisioned.name;
          token.picture = provisioned.image;
          token.sessionToken = (token.jti as string) || crypto.randomUUID();
          token.revoked = false;
          try {
            const twoFa = await prisma.userTwoFactorAuth?.findUnique?.({
              where: { userId: provisioned.id },
              select: { isEnabled: true },
            });
            token.requires2fa = Boolean(twoFa?.isEnabled);
          } catch {
            token.requires2fa = false;
          }
          try {
            await recordSession(provisioned.id, token.sessionToken as string);
          } catch (err) {
            console.error("OAuth session recording error:", err);
          }
        }
      } else if (user) {
        token.id = user.id;
        token.username = (user as unknown as { username: string }).username;
        token.role = (user as unknown as { role: string }).role;
        token.email = user.email ?? null;
        token.name = user.name ?? null;
        token.picture = (user as unknown as { image?: string }).image || null;
        token.sessionToken = (token.jti as string) || crypto.randomUUID();
        token.revoked = false;
        try {
          await recordSession(user.id, token.sessionToken as string);
        } catch (err) {
          console.error("Session recording error in jwt callback:", err);
        }
      }

      // Always sync latest role and username from database if token.id is present
      if (token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { role: true, username: true, email: true, isSuspended: true },
          });
          if (dbUser) {
            if (dbUser.isSuspended) return { revoked: true };
            token.role = dbUser.role;
            if (dbUser.email) token.email = dbUser.email;
            if (dbUser.username) token.username = dbUser.username;
          }
        } catch {
          // ignore lookup errors
        }
      }

      // Sync latest profile avatar if not already on token
      if (token.id && !token.picture) {
        try {
          const profile = await prisma.profile.findUnique({
            where: { userId: token.id as string },
            select: { avatarUrl: true, displayName: true },
          });
          if (profile?.avatarUrl) token.picture = profile.avatarUrl;
          if (profile?.displayName && !token.name) token.name = profile.displayName;
        } catch {
          // ignore lookup errors
        }
      }

      if (token.sessionToken) {
        try {
          const dbSession = await prisma.userSession.findUnique({
            where: { sessionToken: token.sessionToken as string },
            select: { isActive: true },
          });
          if (dbSession && !dbSession.isActive) {
            return { revoked: true };
          }
        } catch {
          // ignore db errors on session check
        }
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
        (session.user as unknown as { sessionToken: string }).sessionToken = token.sessionToken as string;
        (session.user as unknown as { requires2fa?: boolean }).requires2fa = Boolean(token.requires2fa);
        if (token.email) {
          session.user.email = token.email as string;
        }
        if (token.picture) {
          session.user.image = token.picture as string;
        }
        if (token.name) {
          session.user.name = token.name as string;
        }
      }
      return session;
    },
  },
  secret: resolveAuthSecret() || undefined,
};

export const buildDynamicAuthOptions = createDynamicAuthOptions(authOptions);

