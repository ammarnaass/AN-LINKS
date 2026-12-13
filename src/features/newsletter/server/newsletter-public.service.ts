import { prisma } from "@/shared/db";

/** Subscribe an email address from the landing footer into the primary admin subscriber list. */
export async function subscribePlatformFooterNewsletter(
  cleanEmail: string,
  name: unknown
): Promise<{ configured: boolean }> {
  let adminUser = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true },
  });
  if (!adminUser) {
    adminUser = await prisma.user.findFirst({ select: { id: true } });
  }
  if (!adminUser) return { configured: false };

  await prisma.creatorSubscriber.upsert({
    where: {
      creatorId_email: { creatorId: adminUser.id, email: cleanEmail },
    },
    update: { status: "ACTIVE", updatedAt: new Date() },
    create: {
      creatorId: adminUser.id,
      email: cleanEmail,
      name: typeof name === "string" ? name.trim() : null,
      source: "landing_footer",
      status: "ACTIVE",
    },
  });
  return { configured: true };
}

/** Resolve creator ID for scoped newsletter unsubscribe URLs when slug is given. */
export async function resolveCreatorIdForNewsletterUnsubscribe(params: {
  explicitCreatorId: string;
  creatorSlug: string;
}): Promise<{ scoped: boolean; creatorId: string | null }> {
  if (params.explicitCreatorId) {
    return { scoped: true, creatorId: params.explicitCreatorId };
  }
  if (params.creatorSlug) {
    if (typeof prisma.user?.findUnique !== "function") {
      return { scoped: true, creatorId: null };
    }
    const creator = await prisma.user.findUnique({
      where: { username: params.creatorSlug },
      select: { id: true },
    });
    return { scoped: true, creatorId: creator?.id || null };
  }
  return { scoped: false, creatorId: null };
}

/** Mark subscriber UNSUBSCRIBED for a specific creator scope or platform-wide opt-out. */
export async function applyNewsletterUnsubscribe(params: {
  email: string;
  scoped: boolean;
  creatorId: string | null;
}) {
  const { email, scoped, creatorId } = params;
  if (scoped && creatorId) {
    await prisma.creatorSubscriber.updateMany({
      where: { creatorId, email },
      data: { status: "UNSUBSCRIBED" },
    });
    return;
  }

  if (typeof prisma.$transaction === "function") {
    try {
      await prisma.$transaction([
        ...(prisma.user?.updateMany
          ? [prisma.user.updateMany({ where: { email }, data: { newsletterOptOut: true } })]
          : []),
        prisma.creatorSubscriber.updateMany({ where: { email }, data: { status: "UNSUBSCRIBED" } }),
      ]);
      return;
    } catch {
      // Fall through to sequential updates if transactional mock/driver disagrees
    }
  }

  try {
    await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } });
  } catch (err) {
    if (process.env.NODE_ENV !== "test") {
      console.warn("[NewsletterUnsubscribe] Fallback user opt-out update failed:", err);
    }
  }
  await prisma.creatorSubscriber?.updateMany?.({
    where: { email },
    data: { status: "UNSUBSCRIBED" },
  });
}
