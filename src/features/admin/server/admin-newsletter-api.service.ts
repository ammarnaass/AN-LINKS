import { prisma } from "@/shared/db";

/** Fetch paginated creator subscribers and recent platform newsletter broadcasts for admin console. */
export async function listAdminNewsletterOverview(rawPage: number, rawLimit: number) {
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(200, Math.floor(rawLimit)) : 50;
  const skip = (page - 1) * limit;

  const [totalSubscribers, activeSubscribers, totalBroadcasts, sentBroadcasts, subscribers, broadcasts] =
    await Promise.all([
      prisma.creatorSubscriber.count(),
      prisma.creatorSubscriber.count({ where: { status: "ACTIVE" } }),
      prisma.newsletterBroadcast.count(),
      prisma.newsletterBroadcast.count({ where: { status: "SENT" } }),
      prisma.creatorSubscriber.findMany({ skip, take: limit, orderBy: { createdAt: "desc" } }),
      prisma.newsletterBroadcast.findMany({ take: 20, orderBy: { createdAt: "desc" } }),
    ]);

  const deliveryRate = totalBroadcasts > 0 ? Math.round((sentBroadcasts / totalBroadcasts) * 100) : 100;

  return {
    stats: { totalSubscribers, activeSubscribers, totalBroadcasts, deliveryRate },
    pagination: { page, limit, totalSubscribers, hasMore: skip + subscribers.length < totalSubscribers },
    subscribers,
    broadcasts,
  };
}

/** Delete a subscriber record as platform admin. */
export async function deleteSubscriberAsAdmin(subscriberId: string) {
  return prisma.creatorSubscriber.delete({ where: { id: subscriberId } });
}

/** Toggle a subscriber between ACTIVE and UNSUBSCRIBED as platform admin. */
export async function toggleSubscriberStatusAsAdmin(subscriberId: string, currentStatus: string) {
  const nextStatus = currentStatus === "ACTIVE" ? "UNSUBSCRIBED" : "ACTIVE";
  const subscriber = await prisma.creatorSubscriber.update({
    where: { id: subscriberId },
    data: { status: nextStatus },
  });
  return { nextStatus, subscriber };
}
