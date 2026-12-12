import { getDirection } from "@/shared/i18n/utils/direction";
import { getMailerStrings } from "@/shared/i18n/utils/mailer-i18n";
import {
  createUnsubscribeSignature,
  escapeHtml,
  sanitizeHttpUrl,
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
