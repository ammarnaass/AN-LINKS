import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { runInBackground } from "@/shared/lib/background-task";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import {
  buildBioSubscriberWelcomeEmailHtml,
  lookupCreatorNewsletterAndSubscribe,
} from "./welcome-email.helper";

type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface BioSubscriptionBody {
  email?: unknown;
  name?: unknown;
  locale?: unknown;
  [key: string]: unknown;
}

export interface BioSubscriptionOutcome {
  status: number;
  payload: unknown;
}

/** Validate and complete a public bio newsletter subscription with welcome email, CRM sync, and webhook. */
export async function subscribeToBioNewsletter(params: {
  username: string;
  body: BioSubscriptionBody;
  reqLocale: Locale;
  reqOrigin: string;
  t: PublicApiCopy;
}): Promise<BioSubscriptionOutcome> {
  const { username, body, reqLocale, reqOrigin, t } = params;
  if (!username) {
    return { status: 400, payload: { success: false, error: t.usernameReq } };
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : null;
  if (!email || !EMAIL_REGEX.test(email)) {
    return { status: 400, payload: { success: false, error: t.invalidEmailReq } };
  }

  const cleanUsername = username.toLowerCase().trim();
  const result = await lookupCreatorNewsletterAndSubscribe({ cleanUsername, email, name, reqLocale });
  if (result.status === "not_found") {
    return { status: 404, payload: { success: false, error: t.creatorMissing } };
  }
  if (result.status === "disabled") {
    return { status: 400, payload: { success: false, error: t.newsletterDisabled } };
  }
  const { creator, subscriber } = result;

  if (creator.profile?.welcomeSubject && creator.profile?.welcomeBody) {
    const subject = creator.profile.welcomeSubject;
    const html = buildBioSubscriberWelcomeEmailHtml({
      reqOrigin,
      cleanUsername,
      creatorId: creator.id,
      displayName: creator.profile.displayName,
      email,
      welcomeBody: creator.profile.welcomeBody,
      welcomeGiftUrl: creator.profile.welcomeGiftUrl,
      locale: reqLocale,
    });
    await runInBackground(() => sendTransactionalEmail({ to: email, subject, html }));
  }

  await runInBackground(() =>
    upsertAudienceCustomer({ creatorId: creator.id, email, name, tag: "مشترك-نشرة" })
  );

  await Promise.allSettled([
    enqueueWebhookEvent({
      creatorId: creator.id,
      event: "lead.collected",
      payload: {
        subscriberId: subscriber.id,
        email: subscriber.email,
        name: subscriber.name,
        source: "bio_page",
        createdAt: subscriber.createdAt,
      },
    }).catch((err) => console.error("Webhook lead dispatch failed:", err)),
  ]);

  return {
    status: 200,
    payload: { success: true, message: t.subscribedOk, subscriberId: subscriber.id },
  };
}
