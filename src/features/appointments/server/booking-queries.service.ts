import { prisma } from "@/shared/db";

/** Look up published creator profile settings for public booking. */
export async function findPublishedCreatorForBooking(cleanUsername: string) {
  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    include: {
      profile: {
        select: {
          displayName: true,
          isPublished: true,
          timezone: true,
          whatsappAlertsEnabled: true,
        },
      },
    },
  });
  if (!user || user.isSuspended || !user.profile?.isPublished) return null;
  return user;
}

/** Look up an active consultation service owned by the creator. */
export async function findActiveCreatorServiceForBooking(serviceId: string, creatorId: string) {
  return prisma.consultationService.findFirst({
    where: { id: serviceId, creatorId, isActive: true },
  });
}

/** Look up appointment booking with service & creator display info for calendar export. */
export async function findBookingForCalendarExport(id: string) {
  return prisma.appointmentBooking.findUnique({
    where: { id },
    include: {
      service: true,
      creator: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  });
}

/** Look up creator notification preferences for booking cancellation side effects. */
export async function findCreatorNotificationProfile(creatorId: string) {
  return prisma.user.findUnique({
    where: { id: creatorId },
    select: {
      email: true,
      username: true,
      preferredLocale: true,
      profile: { select: { displayName: true, timezone: true, whatsappAlertsEnabled: true } },
    },
  });
}
