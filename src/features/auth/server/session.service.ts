import { prisma } from "@/shared/db";
import { UserSessionDTO, AdminSessionDTO } from "../types/session.types";
import { AUTH_LONG_SESSION_SECONDS } from "./auth-constants";
import { markSessionRevokedInEdge } from "./session-revocation.service";
import { parseSessionUserAgent, redactSessionToken } from "./session-ua.helper";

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

export async function getUserActiveSessions(userId: string, currentToken?: string): Promise<UserSessionDTO[]> {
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
  await markSessionRevokedInEdge(session.sessionToken).catch(() => { });
  await prisma.securityAuditLog?.create?.({
    data: {
      userId,
      eventType: "SESSION_REVOKE",
      details: { sessionId },
    },
  }).catch(() => { });
  return true;
}

export async function getAllPlatformSessions(): Promise<AdminSessionDTO[]> {
  const sessions = await prisma.userSession.findMany({
    where: { isActive: true, expiresAt: { gt: new Date() } },
    include: {
      user: {
        select: {
          email: true,
          role: true,
          username: true,
        },
      },
    },
    orderBy: { lastActive: "desc" },
    take: 100,
  });

  return sessions.map((s) => ({
    id: s.id,
    userId: s.userId,
    userEmail: s.user.email,
    userRole: s.user.role as "ADMIN" | "USER",
    username: s.user.username,
    sessionToken: redactSessionToken(s.sessionToken),
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    deviceType: s.deviceType as "desktop" | "mobile" | "tablet",
    browser: s.browser || "متصفح",
    os: s.os || "نظام",
    isCurrent: false,
    lastActive: s.lastActive.toISOString(),
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  }));
}

export async function adminRevokeSession(sessionId: string): Promise<boolean> {
  const session = await prisma.userSession.findUnique({ where: { id: sessionId } });
  if (!session) return false;

  await prisma.userSession.update({
    where: { id: sessionId },
    data: { isActive: false },
  });
  await markSessionRevokedInEdge(session.sessionToken).catch(() => { });
  return true;
}

export async function revokeAllOtherSessions(
  userId: string,
  currentToken: string
): Promise<number> {
  const activeOthers = await prisma.userSession.findMany?.({
    where: {
      userId,
      isActive: true,
      sessionToken: { not: currentToken },
    },
    select: { sessionToken: true },
  });

  const result = await prisma.userSession.updateMany({
    where: {
      userId,
      isActive: true,
      sessionToken: { not: currentToken },
    },
    data: { isActive: false },
  });

  if (Array.isArray(activeOthers) && activeOthers.length > 0) {
    await Promise.all(
      activeOthers.map((s) => markSessionRevokedInEdge(s.sessionToken).catch(() => { }))
    );
  }
  return result.count;
}

export async function touchSession(sessionToken: string): Promise<void> {
  if (!sessionToken) return;
  try {
    await prisma.userSession.updateMany({
      where: { sessionToken, isActive: true },
      data: { lastActive: new Date() },
    });
  } catch {
    // Non-blocking session touch
  }
}

export async function refreshSessionMetadata(
  sessionToken: string,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<void> {
  if (!sessionToken) return;
  const hasUserAgent = Boolean(userAgent && userAgent.trim());
  const parsed = hasUserAgent ? parseSessionUserAgent(userAgent) : null;
  try {
    await prisma.userSession.updateMany({
      where: { sessionToken, isActive: true },
      data: {
        lastActive: new Date(),
        ...(ipAddress ? { ipAddress } : {}),
        ...(hasUserAgent && parsed
          ? {
              userAgent: userAgent!.trim(),
              browser: parsed.browser,
              os: parsed.os,
              deviceType: parsed.deviceType,
            }
          : {}),
      },
    });
  } catch {
    // Non-blocking metadata refresh
  }
}


