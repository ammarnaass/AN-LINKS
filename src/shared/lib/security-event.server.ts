import { prisma } from "@/shared/db";

/** Persists a security audit log entry without blocking auth flows on DB errors. */
export async function logSecurityEvent(
  userId: string,
  eventType: string,
  ipAddress?: string,
  userAgent?: string,
  details?: Record<string, unknown>
) {
  try {
    await prisma.securityAuditLog.create({
      data: {
        userId,
        eventType,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
        details: details ? JSON.parse(JSON.stringify(details)) : undefined,
      },
    });
  } catch (err) {
    console.error("Failed to log security event:", err);
  }
}
