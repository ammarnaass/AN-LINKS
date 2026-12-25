import { prisma } from "@/shared/db";
import type { UserSessionDTO } from "../types/session.types";
import { AUTH_LONG_SESSION_SECONDS } from "./auth-constants";
import { markSessionRevokedInEdge } from "./session-revocation.service";
import { parseSessionUserAgent, redactSessionToken } from "./session-ua.helper";

export {
  getAllPlatformSessions,
  adminRevokeSession,
  revokeAllOtherSessions,
  touchSession,
  refreshSessionMetadata,
} from "./session-admin.helper";

export async function recordSession(
  userId: string,
  sessionToken: string,
  ipAddress?: string | null,
  userAgent?: string | null,
  ttlSeconds: number = AUTH_LONG_SESSION_SECONDS
): Promise<void> {
  const { browser, os, deviceType } = parseSessionUserAgent(userAgent);
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

  await prisma.userSession.upsert({
    where: { sessionToken },
    update: {
      userId,
      isActive: true,
      expiresAt,
      lastActive: new Date(),
      ipAddress: ipAddress || undefined,
      userAgent: userAgent || undefined,
      browser,
      os,
      deviceType,
    },
    create: {
      userId,
      sessionToken,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      deviceType,
      browser,
      os,
      expiresAt,
      isActive: true,
    },
  });
}

export async function getUserActiveSessions(
  userId: string,
  currentToken?: string
): Promise<UserSessionDTO[]> {
  const sessions = await prisma.userSession.findMany({
    where: { userId, isActive: true, expiresAt: { gt: new Date() } },
    orderBy: { lastActive: "desc" },
  });

  return sessions.map((s) => ({
    id: s.id,
    sessionToken: redactSessionToken(s.sessionToken),
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    deviceType: s.deviceType as "desktop" | "mobile" | "tablet",
    browser: s.browser || "متصفح ويب",
    os: s.os || "نظام تشغيل",
    isCurrent: Boolean(currentToken && s.sessionToken === currentToken),
    lastActive: s.lastActive.toISOString(),
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  }));
}

export async function revokeUserSession(sessionId: string, userId: string): Promise<boolean> {
  const session = await prisma.userSession.findFirst({
    where: { id: sessionId, userId },
  });
  if (!session) return false;

  await prisma.userSession.update({
    where: { id: sessionId },
    data: { isActive: false },
  });
  await markSessionRevokedInEdge(session.sessionToken).catch(() => {});
  await prisma.securityAuditLog
    ?.create?.({
      data: {
        userId,
        eventType: "SESSION_REVOKE",
        details: { sessionId },
      },
    })
    .catch(() => {});
  return true;
}
