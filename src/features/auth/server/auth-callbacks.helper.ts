import crypto from "crypto";
import type { Account, Profile, User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { prisma } from "@/shared/db";
import { AUTH_LONG_SESSION_SECONDS, AUTH_SHORT_SESSION_SECONDS } from "./auth-constants";
import { recordSession } from "./session.service";
import {
  provisionOAuthUser,
  provisionOAuthUserWithReason,
  type ProvisionedOAuthUser,
} from "./oauth-provision.service";
import { markUserAuthStateInEdge, logSecurityEvent } from "@/shared/server";

export { syncActiveUserAndSession } from "./session-sync.helper";

export const OAUTH_PROVIDER_KEYS = new Set(["google", "facebook", "apple"]);

/**
 * Resolves OAuth email-verification status cleanly across providers.
 */
export function resolveOAuthEmailVerification(
  provider: string | undefined,
  profile?: Profile
): { emailVerified: boolean; explicitlyRejected: boolean } {
  const raw = (profile as { email_verified?: boolean | string } | undefined)?.email_verified;
  if (raw === false || raw === "false") return { emailVerified: false, explicitlyRejected: true };
  const emailVerified = raw === true || raw === "true";
  if (provider === "facebook" && !emailVerified) return { emailVerified: false, explicitlyRejected: false };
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
    const { emailVerified, explicitlyRejected } = resolveOAuthEmailVerification(account.provider, profile);
    if (explicitlyRejected) return false;
    const result = await provisionOAuthUserWithReason(user.email, user.name, user.image, undefined, {
      emailVerified,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
    });
    if (!result.ok) {
      return result.reason === "ACCOUNT_NOT_LINKED" ? "/login?error=OAuthAccountNotLinked" : false;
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
  await recordSession(provisioned.id, token.sessionToken as string, ip, userAgent, AUTH_LONG_SESSION_SECONDS).catch((err) => {
    oauthSessionSaved = false;
    console.error("OAuth session recording error:", err);
  });
  if (!oauthSessionSaved) return { revoked: true };

  await markUserAuthStateInEdge(provisioned.id, { isSuspended: false, role: provisioned.role }).catch(() => {});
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

  await markUserAuthStateInEdge(user.id, { isSuspended: false, role: token.role as string }).catch(() => {});
  return token;
}
