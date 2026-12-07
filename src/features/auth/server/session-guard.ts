import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { authOptions } from "./auth.options";
import { resolveAuthSecret } from "./auth-secret";
import {
  SESSION_TOKEN_SYMBOL,
  SESSION_VERIFIED_IN_JWT,
  isSecureCookieEnvironment,
} from "./auth-constants";
import { prisma } from "@/shared/db";
import { touchSession } from "./session.service";
import { OAUTH_2FA_COOKIE, verifyOAuth2faProof } from "./oauth-2fa.service";

export interface AuthUser {
  id: string;
  username: string;
  email?: string | null;
  name?: string | null;
  role: string;
  image?: string | null;
  sessionToken?: string;
  requires2fa?: boolean;
}

export interface AuthStatusResult {
  isAuthenticated: boolean;
  isRegistered: boolean;
  isAdmin: boolean;
  requires2fa?: boolean;
  user: AuthUser | null;
  sessionToken: string | null;
}

const UNAUTHENTICATED_RESULT: AuthStatusResult = {
  isAuthenticated: false,
  isRegistered: false,
  isAdmin: false,
  user: null,
  sessionToken: null,
};

async function resolveSessionTokenFallback(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const jwtToken = await getToken({
      req: { cookies: cookieStore } as never,
      secret: resolveAuthSecret() || undefined,
      secureCookie: isSecureCookieEnvironment(),
    });
    return typeof jwtToken?.sessionToken === "string" ? jwtToken.sessionToken : null;
  } catch {
    return null;
  }
}

export async function getServerAuthStatus(): Promise<AuthStatusResult> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return UNAUTHENTICATED_RESULT;
    }

    const user = session.user as unknown as AuthUser & { isDeleted?: boolean; isSuspended?: boolean };
    if (user.isDeleted || user.isSuspended) {
      return UNAUTHENTICATED_RESULT;
    }
    const symbolSessionToken = (session as unknown as Record<symbol, unknown>)[SESSION_TOKEN_SYMBOL];
    const sessionToken =
      user.sessionToken ||
      (typeof symbolSessionToken === "string" ? symbolSessionToken : null) ||
      (await resolveSessionTokenFallback());
    if (!sessionToken) {
      return UNAUTHENTICATED_RESULT;
    }

    const verifiedInJwt =
      (session as unknown as Record<symbol, unknown>)[SESSION_VERIFIED_IN_JWT] === true;

    if (!verifiedInJwt) {
      if (user.requires2fa) {
        let proof: string | undefined;
        try {
          const cookieStore = await cookies();
          proof = cookieStore.get(OAUTH_2FA_COOKIE)?.value;
        } catch {
          proof = undefined;
        }
        if (!verifyOAuth2faProof(proof, user.id, sessionToken)) {
          return {
            ...UNAUTHENTICATED_RESULT,
            requires2fa: true,
          };
        }
      }

      const dbSession = await prisma.userSession.findUnique({
        where: { sessionToken },
        select: {
          isActive: true,
          expiresAt: true,
          user: { select: { isSuspended: true, isDeleted: true } },
        },
      });

      const isExpired = dbSession?.expiresAt ? dbSession.expiresAt < new Date() : false;
      if (!dbSession || !dbSession.isActive || isExpired || dbSession.user?.isSuspended || dbSession.user?.isDeleted) {
        return UNAUTHENTICATED_RESULT;
      }
    }

    touchSession(sessionToken).catch(() => {});

    return {
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: user.role === "ADMIN",
      user,
      sessionToken,
    };
  } catch {
    return UNAUTHENTICATED_RESULT;
  }
}

export async function requireAuth(): Promise<AuthUser> {
  const status = await getServerAuthStatus();
  if (!status.isAuthenticated || !status.user) {
    throw new Error("UNAUTHORIZED");
  }
  return status.user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return user;
}
