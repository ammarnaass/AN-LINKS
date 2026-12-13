import type { JWT } from "next-auth/jwt";
import { prisma } from "@/shared/db";
import { SESSION_VERIFIED_IN_JWT } from "./auth-constants";
import { markUserAuthStateInEdge } from "@/shared/server";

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
    if (!isInitialSignIn && (!dbSession || !dbSession.isActive || isExpired)) return { revoked: true };
    if (dbSession && (!dbSession.isActive || isExpired)) return { revoked: true };
  } catch {
    return { revoked: true };
  }

  (token as Record<symbol, unknown>)[SESSION_VERIFIED_IN_JWT] = true;
  return token;
}
