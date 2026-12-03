import { prisma } from "@/shared/db";

/** Checks whether the given OAuth provider+accountId+email is already bound to a user via OAUTH_LINK logs. */
export async function hasBoundOAuthIdentity(
  userId: string,
  provider?: string,
  providerAccountId?: string,
  currentEmail?: string
): Promise<boolean> {
  if (!provider || !providerAccountId) return false;
  try {
    const links = await prisma.securityAuditLog?.findMany?.({
      where: { userId, eventType: "OAUTH_LINK" },
      select: { details: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    if (!Array.isArray(links)) return false;
    return links.some((entry) => {
      const details = entry.details as {
        provider?: string;
        providerAccountId?: string;
        email?: string | null;
      } | null;
      if (details?.provider !== provider || details?.providerAccountId !== providerAccountId) {
        return false;
      }
      if (currentEmail && details?.email && details.email.toLowerCase() !== currentEmail) {
        return false;
      }
      return true;
    });
  } catch {
    return false;
  }
}

/** Records a non-blocking OAUTH_LINK audit entry binding a provider identity to a user. */
export async function recordOAuthIdentityLink(
  userId: string,
  provider?: string,
  providerAccountId?: string,
  email?: string
): Promise<void> {
  if (!provider || !providerAccountId) return;
  try {
    await prisma.securityAuditLog?.create?.({
      data: {
        userId,
        eventType: "OAUTH_LINK",
        details: { provider, providerAccountId, email: email || null },
      },
    });
  } catch {
    // Non-blocking audit log write
  }
}
