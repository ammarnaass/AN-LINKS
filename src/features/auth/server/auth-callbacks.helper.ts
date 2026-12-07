import crypto from "crypto";
import type { Account, Profile, User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { prisma } from "@/shared/db";
import {
  AUTH_LONG_SESSION_SECONDS,
  AUTH_SHORT_SESSION_SECONDS,
  SESSION_VERIFIED_IN_JWT,
} from "./auth-constants";
import { recordSession } from "./session.service";
import {
  provisionOAuthUser,
  provisionOAuthUserWithReason,
  type ProvisionedOAuthUser,
} from "./oauth-provision.service";
import { markUserAuthStateInEdge } from "./session-revocation.service";
import { logSecurityEvent } from "@/features/settings/server/security.service";

export const OAUTH_PROVIDER_KEYS = new Set(["google", "facebook", "apple"]);

/**
 * Resolves OAuth email-verification status cleanly across providers.
 * - Explicitly unverified claims (`email_verified === false | "false"`) are rejected.
 * - Auto-linking to an existing local account requires BOTH a verified provider claim
 *   (`email_verified === true | "true"`) and a verified local `User.emailVerified`.
 * - Facebook Graph API `/me` omits `email_verified`; unbound conflicts route to
 *   `/login?error=OAuthAccountNotLinked` so existing users sign in via their original
 *   method instead of silently overwriting unverified accounts or getting locked out.
 */
export function resolveOAuthEmailVerification(
  provider: string | undefined,
  profile?: Profile
): { emailVerified: boolean; explicitlyRejected: boolean } {
  const raw = (profile as { email_verified?: boolean | string } | undefined)?.email_verified;
  if (raw === false || raw === "false") {
    return { emailVerified: false, explicitlyRejected: true };
  }
  const emailVerified = raw === true || raw === "true";
  if (provider === "facebook" && !emailVerified) {
    return { emailVerified: false, explicitlyRejected: false };
  }
  return { emailVerified, explicitlyRejected: false };
}

/** Provisions/verifies an OAuth user during NextAuth's signIn callback. */
export async function handleOAuthSignIn(params: {
  user: User;
  account: Account | null;
  profile?: Profile;
}): Promise<boolean | string> {
  const { user, account, profile } = params;
  if (account?.provider && OAUTH_PROVIDER_KEYS.has(account.provider)) {
    const { emailVerified, explicitlyRejected } = resolveOAuthEmailVerification(
      account.provider,
      profile
    );
    if (explicitlyRejected) return false;
    const result = await provisionOAuthUserWithReason(user.email, user.name, user.image, undefined, {
      emailVerified,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
    });
    if (!result.ok) {
      return result.reason === "ACCOUNT_NOT_LINKED"
        ? "/login?error=OAuthAccountNotLinked"
        : false;
    }
    (user as unknown as { provisioned?: ProvisionedOAuthUser }).provisioned = result.user;
  }
  return true;
}

/** Initializes JWT claims and persists DB/Edge state for an OAuth sign-in. */
export async function applyOAuthJwtSignIn(params: {
  token: JWT;
  user: User;
  account: Account;
  profile?: Profile;
  ip: string | null;
  userAgent: string | null;
}): Promise<JWT> {
  const { token, user, account, profile, ip, userAgent } = params;
  if (!user?.email) return { revoked: true };

  const { emailVerified } = resolveOAuthEmailVerification(account.provider, profile);
  const cached = (user as unknown as { provisioned?: Awaited<ReturnType<typeof provisionOAuthUser>> }).provisioned;
  const provisioned =
    cached ||
    (await provisionOAuthUser(user.email, user.name, user.image, undefined, {
      emailVerified,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
    }));
  if (!provisioned) return { revoked: true };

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
  if (!oauthSessionSaved) return { revoked: true };

  await markUserAuthStateInEdge(provisioned.id, {
    isSuspended: false,
    role: provisioned.role,
  }).catch(() => {});

  if (!token.requires2fa) {
    void logSecurityEvent(provisioned.id, "LOGIN", ip ?? undefined, userAgent ?? undefined, {
      method: account.provider.toUpperCase(),
    }).catch(() => {});
  }

  return token;
}

/** Initializes JWT claims and persists DB/Edge state for a credentials sign-in. */
export async function applyCredentialsJwtSignIn(params: {
  token: JWT;
  user: User;
  ip: string | null;
  userAgent: string | null;
}): Promise<JWT> {
  const { token, user, ip, userAgent } = params;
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
  token.rememberMe = rememberMe;
  token.rememberExpiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

  let credSessionSaved = true;
  await recordSession(user.id, token.sessionToken as string, ip, userAgent, ttlSeconds).catch((err) => {
    credSessionSaved = false;
    console.error("Session recording error in jwt callback:", err);
  });
  if (!credSessionSaved) return { revoked: true };

  await markUserAuthStateInEdge(user.id, {
    isSuspended: false,
    role: token.role as string,
  }).catch(() => {});

  return token;
}

/** Syncs latest user role/suspension/profile and verifies active UserSession in DB (fail-closed). */
export async function syncActiveUserAndSession(token: JWT, isInitialSignIn: boolean): Promise<JWT> {
  if (typeof token.rememberExpiresAt === "number" && Math.floor(Date.now() / 1000) > token.rememberExpiresAt) {
    return { revoked: true };
  }

  if (token.id) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: token.id as string },
        select: {
          role: true,
          username: true,
          email: true,
          emailVerified: true,
          isSuspended: true,
          isDeleted: true,
          profile: { select: { avatarUrl: true, displayName: true } },
        },
      });
      if (!dbUser || dbUser.isSuspended || dbUser.isDeleted) {
        if (dbUser?.isSuspended || dbUser?.isDeleted) {
          await markUserAuthStateInEdge(token.id as string, {
            isSuspended: Boolean(dbUser.isSuspended),
            isDeleted: Boolean(dbUser.isDeleted),
          }).catch(() => {});
        }
        return { revoked: true };
      }
      token.role = dbUser.role;
      if (dbUser.email) token.email = dbUser.email;
      if (dbUser.emailVerified !== undefined) {
        token.emailVerified = dbUser.emailVerified ? dbUser.emailVerified.toISOString() : null;
      }
      if (dbUser.username) token.username = dbUser.username;
      if (dbUser.profile) {
        token.picture = dbUser.profile.avatarUrl || null;
        if (dbUser.profile.displayName) token.name = dbUser.profile.displayName;
      }
    } catch {
      return { revoked: true };
    }
  }

  if (!token.sessionToken) return { revoked: true };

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

  (token as Record<symbol, unknown>)[SESSION_VERIFIED_IN_JWT] = true;
  return token;
}
