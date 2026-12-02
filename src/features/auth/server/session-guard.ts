import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { authOptions } from "./auth.options";
import { resolveAuthSecret } from "./auth-secret";
import { isSecureCookieEnvironment } from "./auth-constants";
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

export async function getServerAuthStatus(): Promise<AuthStatusResult> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
    }

    const user = session.user as unknown as AuthUser;
    let sessionToken = user.sessionToken || null;
    if (!sessionToken) {
      try {
        const cookieStore = await cookies();
        const jwtToken = await getToken({
          req: { cookies: cookieStore } as never,
          secret: resolveAuthSecret() || undefined,
          secureCookie: isSecureCookieEnvironment(),
        });
        sessionToken = typeof jwtToken?.sessionToken === "string" ? jwtToken.sessionToken : null;
      } catch {
        sessionToken = null;
      }
    }

    if (!sessionToken) {
      return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
    }

    if (user.requires2fa) {
      if (!sessionToken) {
        return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
      }
      let proof: string | undefined;
      try {
        const cookieStore = await cookies();
        proof = cookieStore.get(OAUTH_2FA_COOKIE)?.value;
      } catch {
        proof = undefined;
      }
      if (!verifyOAuth2faProof(proof, user.id, sessionToken)) {
        return {
          isAuthenticated: false,
          isRegistered: false,
          isAdmin: false,
          requires2fa: true,
          user: null,
          sessionToken: null,
        };
      }
    }

    if (sessionToken) {
      const dbSession = await prisma.userSession.findUnique({
        where: { sessionToken },
        select: { isActive: true, expiresAt: true },
      });

      const isExpired = dbSession?.expiresAt ? dbSession.expiresAt < new Date() : false;
      if (!dbSession || !dbSession.isActive || isExpired) {
        return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
      }

      touchSession(sessionToken).catch(() => {});
    }

    return {
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: user.role === "ADMIN",
      user,
      sessionToken,
    };
  } catch {
    return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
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
