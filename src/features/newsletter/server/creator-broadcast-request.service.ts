import type { NextRequest } from "next/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { getMailerStrings } from "@/shared/i18n/utils/mailer-i18n";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { buildBroadcastHtml } from "./broadcast-html";
import { dispatchCreatorNewsletterBroadcast } from "./broadcast-dispatch.helper";
import { getCreatorBroadcastSenderInfo } from "./broadcast-api.helper";

type SettingsApiCopy = ReturnType<typeof getSettingsApiCopy>;

export interface CreatorBroadcastOutcome {
  status: number;
  payload: unknown;
}

/** Validate and dispatch a creator newsletter broadcast (test or live/resume) from an HTTP request. */
export async function dispatchCreatorBroadcastFromRequest(params: {
  request: NextRequest;
  creatorId: string;
  creatorEmail?: string | null;
  body: Record<string, unknown>;
  reqLocale: Locale;
  t: SettingsApiCopy;
}): Promise<CreatorBroadcastOutcome> {
  const { request, creatorId, creatorEmail, body, reqLocale, t } = params;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const testOnly = Boolean(body.testOnly);
  const resumeBroadcastId = typeof body.resumeBroadcastId === "string" ? body.resumeBroadcastId.trim() : "";

  if (!subject) return { status: 400, payload: { success: false, error: t.campaignTitleReq } };
  if (!content) return { status: 400, payload: { success: false, error: t.campaignBodyReq } };

  const creator = await getCreatorBroadcastSenderInfo(creatorId);
  const creatorName = creator?.profile?.displayName || creator?.username || "Creator";
  const resolvedMailLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : creator?.preferredLocale);
  const tMail = getSettingsApiCopy(resolvedMailLocale);

  if (testOnly) {
    const recipient = creator?.email || creatorEmail;
    if (!recipient) {
      return { status: 400, payload: { success: false, error: tMail.noTestEmail } };
    }
    const mailCopy = getMailerStrings(resolvedMailLocale);
    const html = buildBroadcastHtml({ creatorName, subject, content, isTest: true, locale: resolvedMailLocale });
    await sendTransactionalEmail({ to: recipient, subject: `[${mailCopy.broadcastTestLabel}] ${subject}`, html, text: content });
    return { status: 200, payload: { success: true, message: tMail.testSentOk(recipient) } };
  }

  const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
  const result = await dispatchCreatorNewsletterBroadcast({
    creatorId,
    creatorName,
    creatorSlug: creator?.username || creatorId,
    baseUrl,
    subject,
    content,
    resumeBroadcastId,
    locale: resolvedMailLocale,
  });
  return { status: result.status, payload: result.body };
}
