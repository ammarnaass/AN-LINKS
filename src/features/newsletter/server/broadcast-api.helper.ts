import { prisma } from "@/shared/db";

/** List recent 50 newsletter broadcasts created by the user. */
export async function listCreatorNewsletterBroadcasts(creatorId: string) {
  return prisma.newsletterBroadcast.findMany({
    where: { creatorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

/** Load creator contact identity & locale for test/live newsletter dispatch. */
export async function getCreatorBroadcastSenderInfo(creatorId: string) {
  return prisma.user.findUnique({
    where: { id: creatorId },
    select: { email: true, username: true, preferredLocale: true, profile: { select: { displayName: true } } },
  });
}
