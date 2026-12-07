import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { escapeHtml } from "@/shared/lib/html-escape";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { toIntlLocale } from "@/shared/i18n/utils/direction";
import { getMailerStrings, resolveMailLocale, wrapMailCard } from "@/shared/i18n/utils/mailer-i18n";

const RENEWAL_DEADLINE_MS = 8000;

export function buildMembershipRenewalEmail(
  courseTitle: string,
  expiryLabel: string,
  locale: Locale | string = "ar"
): string {
  const mailLocale = resolveMailLocale(locale);
  const copy = getMailerStrings(mailLocale);
  return wrapMailCard({
    locale: mailLocale,
    title: copy.renewalTitle,
    bodyHtml: `<p>${copy.renewalBody(courseTitle, expiryLabel)}</p><p>${escapeHtml(copy.renewalNote)}</p>`,
  });
}

/** Suspends expired memberships first, then sends 3-day expiration reminders within deadline. */
export async function processMembershipLifecycle(locale: Locale | string = "ar") {
  const now = new Date();
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const startedAt = Date.now();
  const mailLocale = resolveMailLocale(locale);

  const suspended = await prisma.courseEnrollment.updateMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });

  const expiring = await prisma.courseEnrollment.findMany({
    where: {
      status: "ACTIVE",
      renewalReminderSentAt: null,
      expiresAt: { gt: now, lte: inThreeDays },
    },
    include: {
      product: {
        select: {
          title: true,
          price: true,
          currency: true,
          creatorId: true,
          creator: { select: { preferredLocale: true } },
        },
      },
    },
    take: 50,
  });

  let remindersSent = 0;
  for (const enr of expiring) {
    if (Date.now() - startedAt >= RENEWAL_DEADLINE_MS) break;
    try {
      const enrCreatorLocale = (
        enr.product as { creator?: { preferredLocale?: string | null } } | undefined
      )?.creator?.preferredLocale;
      const itemLocale = resolveMailLocale(enrCreatorLocale || mailLocale);
      const itemCopy = getMailerStrings(itemLocale);
      const courseTitle = enr.product?.title || itemCopy.renewalFallbackTitle;
      const expiryLabel = enr.expiresAt ? enr.expiresAt.toLocaleDateString(toIntlLocale(itemLocale)) : "";
      const emailRes = await sendTransactionalEmail({
        to: enr.buyerEmail,
        subject: itemCopy.renewalSubject(courseTitle),
        html: buildMembershipRenewalEmail(courseTitle, expiryLabel, itemLocale),
      });
      if (emailRes && emailRes.sent === false) {
        continue;
      }
      await prisma.courseEnrollment.update({
        where: { id: enr.id },
        data: { renewalReminderSentAt: now },
      });
      remindersSent += 1;
    } catch (err) {
      console.error("Failed membership reminder for:", enr.id, err);
    }
  }

  return {
    remindersSent,
    expiredSuspended: suspended.count,
  };
}
