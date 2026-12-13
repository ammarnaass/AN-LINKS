import { prisma } from "@/shared/db";
import { getDirection } from "@/shared/i18n/utils/direction";
import { getMailerStrings } from "@/shared/i18n/utils/mailer-i18n";
import {
  createUnsubscribeSignature,
  escapeHtml,
  sanitizeHttpUrl,
  verifyUnsubscribeSignature,
} from "@/shared/lib/html-escape";
import type { Locale } from "@/shared/i18n/types/i18n.types";

/** Build localized RTL/LTR HTML body for bio page newsletter welcome email with signed unsubscribe URL. */
export function buildBioSubscriberWelcomeEmailHtml(params: {
  reqOrigin: string;
  cleanUsername: string;
  creatorId: string;
  displayName: string | null;
  email: string;
  welcomeBody: string;
  welcomeGiftUrl: string | null;
  locale: Locale;
}): string {
  const { reqOrigin, cleanUsername, creatorId, displayName, email, welcomeBody, welcomeGiftUrl, locale } = params;
  const safeGiftUrl = sanitizeHttpUrl(welcomeGiftUrl);
  const safeCreatorName = escapeHtml(displayName || cleanUsername);
  const safeBody = escapeHtml(welcomeBody).replace(/\n/g, "<br/>");
  const baseUrl = (process.env.NEXTAUTH_URL || reqOrigin || "").replace(/\/$/, "");
  const unsubSig = createUnsubscribeSignature(creatorId, email);
  const unsubUrl = `${baseUrl}/api/bio/${encodeURIComponent(cleanUsername)}/unsubscribe?email=${encodeURIComponent(email)}&sig=${encodeURIComponent(unsubSig)}`;
  const mailCopy = getMailerStrings(locale);
  const mailDir = getDirection(locale);

  let html = `<div dir="${mailDir}" lang="${locale}" style="font-family: sans-serif; line-height: 1.6; color: #1e293b;">
        <h2>${escapeHtml(mailCopy.welcomeHeading)}</h2>
        <p>${safeBody}</p>`;
  if (safeGiftUrl) {
    html += `<p><a href="${escapeHtml(safeGiftUrl)}" style="display: inline-block; background-color: #4edea3; color: #003822; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">${escapeHtml(mailCopy.welcomeGiftCta)}</a></p>`;
  }
  html += `<p style="margin-top: 24px; font-size: 14px; color: #64748b;">${mailCopy.welcomeRegards(safeCreatorName)}</p>`;
  html += `<p style="margin-top: 16px; font-size: 11px; color: #94a3b8;"><a href="${escapeHtml(unsubUrl)}" style="color: #94a3b8;">${escapeHtml(mailCopy.welcomeUnsub)}</a></p></div>`;
  return html;
}

/** Verify creator newsletter availability and upsert active audience subscriber record. */
export async function lookupCreatorNewsletterAndSubscribe(params: {
  cleanUsername: string;
  email: string;
  name: string | null;
  reqLocale: Locale;
}) {
  const { cleanUsername, email, name, reqLocale } = params;
  const creator = await prisma.user.findUnique({
    where: { username: cleanUsername },
    select: {
      id: true,
      isSuspended: true,
      profile: {
        select: {
          newsletterEnabled: true,
          displayName: true,
          welcomeSubject: true,
          welcomeBody: true,
          welcomeGiftUrl: true,
        },
      },
    },
  });

  if (!creator || creator.isSuspended) return { status: "not_found" as const };
  if (creator.profile && creator.profile.newsletterEnabled === false) return { status: "disabled" as const };

  const subscriber = await prisma.creatorSubscriber.upsert({
    where: { creatorId_email: { creatorId: creator.id, email } },
    update: { name: name || undefined, status: "ACTIVE", preferredLocale: reqLocale },
    create: { creatorId: creator.id, email, name, source: "bio_page", preferredLocale: reqLocale, status: "ACTIVE" },
  });

  return { status: "ok" as const, creator, subscriber };
}

/** Verify signed unsubscribe token for a creator bio newsletter subscriber and mark UNSUBSCRIBED. */
export async function unsubscribeCreatorAudienceSubscriber(params: {
  username: string;
  email: string;
  sig: string;
}): Promise<boolean> {
  const creator = await prisma.user.findUnique({
    where: { username: params.username.toLowerCase().trim() },
    select: { id: true },
  });
  if (!creator || !verifyUnsubscribeSignature(creator.id, params.email, params.sig)) {
    return false;
  }
  await prisma.creatorSubscriber.updateMany({
    where: { creatorId: creator.id, email: params.email },
    data: { status: "UNSUBSCRIBED" },
  });
  return true;
}
