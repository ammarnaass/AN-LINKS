import { prisma } from "@/shared/db";
import { sanitizeHttpUrl } from "@/shared/lib/html-escape";

/** Load creator newsletter card copy and welcome-gift configuration. */
export async function getCreatorNewsletterSettings(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      displayName: true, accentColor: true, newsletterEnabled: true, newsletterTitle: true,
      newsletterSubtitle: true, newsletterButtonText: true, welcomeSubject: true, welcomeBody: true, welcomeGiftUrl: true,
    },
  });
  return {
    newsletterEnabled: profile?.newsletterEnabled !== false,
    newsletterTitle: profile?.newsletterTitle || "",
    newsletterSubtitle: profile?.newsletterSubtitle || "",
    newsletterButtonText: profile?.newsletterButtonText || "",
    welcomeSubject: profile?.welcomeSubject || "",
    welcomeBody: profile?.welcomeBody || "",
    welcomeGiftUrl: profile?.welcomeGiftUrl || "",
    displayName: profile?.displayName || "",
    accentColor: profile?.accentColor || "#3B82F6",
  };
}

/** Sanitize and persist creator newsletter card and welcome-gift settings. */
export async function updateCreatorNewsletterSettings(userId: string, body: Record<string, unknown>) {
  const data: Record<string, unknown> = {};
  if (typeof body.newsletterEnabled === "boolean") data.newsletterEnabled = body.newsletterEnabled;
  for (const k of ["newsletterTitle", "newsletterSubtitle", "newsletterButtonText", "welcomeSubject", "welcomeBody"] as const) {
    if (body[k] !== undefined) data[k] = typeof body[k] === "string" ? body[k].trim() || null : null;
  }
  if (body.welcomeGiftUrl !== undefined) {
    const rawUrl = typeof body.welcomeGiftUrl === "string" ? body.welcomeGiftUrl.trim() : "";
    data.welcomeGiftUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : null;
  }
  return prisma.profile.update({
    where: { userId },
    data,
    select: {
      newsletterEnabled: true, newsletterTitle: true, newsletterSubtitle: true, newsletterButtonText: true,
      welcomeSubject: true, welcomeBody: true, welcomeGiftUrl: true,
    },
  });
}
