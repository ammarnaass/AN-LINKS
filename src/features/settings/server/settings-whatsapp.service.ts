import { prisma } from "@/shared/db";

/** Read creator WhatsApp instant alert preference. */
export async function getCreatorWhatsappStatus(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { whatsappAlertsEnabled: true } });
  return profile?.whatsappAlertsEnabled ?? false;
}

/** Enable or disable creator WhatsApp order/booking alerts. */
export async function updateCreatorWhatsappStatus(userId: string, userName: string | null | undefined, enabled: boolean) {
  const updated = await prisma.profile.upsert({
    where: { userId },
    create: { userId, displayName: userName || "Creator", whatsappAlertsEnabled: enabled },
    update: { whatsappAlertsEnabled: enabled },
    select: { whatsappAlertsEnabled: true },
  });
  return updated.whatsappAlertsEnabled;
}
