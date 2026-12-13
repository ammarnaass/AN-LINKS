import { prisma } from "@/shared/db";

/** Fetch link publish state, schedule window, owner visibility, and PIN for public PIN verification. */
export async function findPublicLinkForPinVerification(linkId: string) {
  return prisma.link.findUnique({
    where: { id: linkId },
    select: {
      id: true,
      pinCode: true,
      isActive: true,
      isArchived: true,
      scheduledStart: true,
      scheduledEnd: true,
      user: {
        select: {
          isSuspended: true,
          isDeleted: true,
          profile: { select: { isPublished: true } },
        },
      },
    },
  });
}
