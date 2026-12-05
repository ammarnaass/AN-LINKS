import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/shared/db";
import { hashPassword, verifyPassword } from "@/shared/lib/password";
import {
  AUTH_LONG_SESSION_SECONDS,
  OAUTH_2FA_COOKIE,
  SESSION_TOKEN_SYMBOL,
  SESSION_VERIFIED_IN_JWT,
  isSecureCookieEnvironment,
} from "./auth-constants";
import { verifyOAuth2faProof } from "./oauth-2fa.service";
import { resolveAuthSecret } from "./auth-secret";
import { markSessionRevokedInEdge } from "./session-revocation.service";
import { logSecurityEvent } from "@/features/settings/server/security.service";
import { createDynamicAuthOptions } from "./dynamic-auth";
import { authorizeCredentials, resolveRequestMeta } from "./credentials-authorize.helper";
import {
  OAUTH_PROVIDER_KEYS,
  applyCredentialsJwtSignIn,
  applyOAuthJwtSignIn,
  handleOAuthSignIn,
  syncActiveUserAndSession,
} from "./auth-callbacks.helper";

export { hashPassword, verifyPassword };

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
      authorize: authorizeCredentials,
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      return handleOAuthSignIn({ user, account, profile });
    },
    async jwt({ token, user, account, profile }) {
      const isInitialSignIn = Boolean(user);
      const { ip, userAgent } = isInitialSignIn
        ? await resolveRequestMeta()
        : { ip: null, userAgent: null };

      if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider)) {
        token = await applyOAuthJwtSignIn({
          token,
          user: user!,
          account,
          profile,
          ip,
          userAgent,
        });
        if (token.revoked) return token;
      } else if (user) {
        token = await applyCredentialsJwtSignIn({
          token,
          user,
          ip,
          userAgent,
        });
        if (token.revoked) return token;
      }

      return syncActiveUserAndSession(token, isInitialSignIn);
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
        if (token.emailVerified !== undefined) {
          (session.user as unknown as { emailVerified?: string | null }).emailVerified =
            (token.emailVerified as string | null) ?? null;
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
      if (typeof token.sessionToken === "string") {
        (session as unknown as Record<symbol, unknown>)[SESSION_TOKEN_SYMBOL] = token.sessionToken;
      }
      if ((token as Record<symbol, unknown>)[SESSION_VERIFIED_IN_JWT] === true) {
        (session as unknown as Record<symbol, unknown>)[SESSION_VERIFIED_IN_JWT] = true;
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
