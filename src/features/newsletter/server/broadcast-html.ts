import { escapeHtml } from "@/shared/lib/html-escape";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getDirection } from "@/shared/i18n/utils/direction";
import { getMailerStrings, resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";

/**
 * Builds the HTML body for creator newsletter broadcast and preview emails.
 */
export function buildBroadcastHtml(options: {
  creatorName: string;
  subject: string;
  content: string;
  isTest?: boolean;
  unsubscribeUrl?: string;
  locale?: Locale | string | null;
}): string {
  const mailLocale = resolveMailLocale(options.locale);
  const dir = getDirection(mailLocale);
  const copy = getMailerStrings(mailLocale);
  const formattedContent = options.content
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((p) => `<p style="margin: 0 0 16px 0; line-height: 1.8; color: #cbd5e1;">${escapeHtml(p)}</p>`)
    .join("");

  const safeCreatorName = escapeHtml(options.creatorName);
  const safeSubject = escapeHtml(options.subject);
  const unsubHtml = options.unsubscribeUrl
    ? `<p style="margin: 8px 0 0 0;"><a href="${escapeHtml(options.unsubscribeUrl)}" style="color: #94a3b8; text-decoration: underline;">${escapeHtml(copy.unsubscribe)}</a></p>`
    : "";

  return `
    <div dir="${dir}" lang="${mailLocale}" style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 28px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
      ${options.isTest ? `<div style="background: #eab308; color: #000; padding: 6px 12px; border-radius: 6px; font-weight: bold; font-size: 11px; margin-bottom: 16px; display: inline-block;">${escapeHtml(copy.broadcastTestBanner)}</div>` : ""}
      <div style="border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px;">
        <h3 style="margin: 0; color: #4edea3; font-size: 16px;">${escapeHtml(copy.broadcastHeader(options.creatorName))}</h3>
        <h1 style="margin: 8px 0 0 0; font-size: 20px; color: #ffffff;">${safeSubject}</h1>
      </div>
      <div style="font-size: 14px;">
        ${formattedContent}
      </div>
      <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #1e293b; font-size: 11px; color: #64748b; text-align: center;">
        ${escapeHtml(copy.broadcastFooter(safeCreatorName))}
        ${unsubHtml}
      </div>
    </div>
  `;
}
