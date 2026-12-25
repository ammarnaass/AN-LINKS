import { prisma } from "@/shared/db";
import type { AdminSessionDTO } from "../types/session.types";
import { markSessionRevokedInEdge } from "./session-revocation.service";
import { parseSessionUserAgent, redactSessionToken } from "./session-ua.helper";

export async function getAllPlatformSessions(): Promise<AdminSessionDTO[]> {
  const sessions = await prisma.userSession.findMany({
    where: { isActive: true, expiresAt: { gt: new Date() } },
    include: {
      user: { select: { email: true, role: true, username: true } },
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
  await markSessionRevokedInEdge(session.sessionToken).catch(() => {});
  return true;
}

export async function revokeAllOtherSessions(
  userId: string,
  currentToken: string
): Promise<number> {
  const activeOthers = await prisma.userSession.findMany?.({
    where: { userId, isActive: true, sessionToken: { not: currentToken } },
    select: { sessionToken: true },
  });

  const result = await prisma.userSession.updateMany({
    where: { userId, isActive: true, sessionToken: { not: currentToken } },
    data: { isActive: false },
  });

  if (Array.isArray(activeOthers) && activeOthers.length > 0) {
    await Promise.all(
      activeOthers.map((s) => markSessionRevokedInEdge(s.sessionToken).catch(() => {}))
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
