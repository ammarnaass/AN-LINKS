import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth.options";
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
    const sessionToken = user.sessionToken || null;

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
        return { isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null };
      }
    }

    if (sessionToken) {
      const dbSession = await prisma.userSession.findUnique({
        where: { sessionToken },
        select: { isActive: true },
      });

      if (!dbSession || !dbSession.isActive) {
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
