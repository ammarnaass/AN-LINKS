import { escapeHtml } from "@/shared/lib/html-escape";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getMailerStrings, resolveMailLocale, wrapMailCard } from "@/shared/i18n/utils/mailer-i18n";

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  sent: boolean;
  provider: "resend" | "console";
  messageId?: string;
  error?: string;
}

/**
 * Dispatches transactional email via Resend REST API when `RESEND_API_KEY` is configured,
 * or safely logs to stdout in local development/test environments.
 */
export async function sendTransactionalEmail(
  payload: SendEmailPayload
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "AN LINKS <noreply@anlinks.app>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error("[MAILER:PROD] RESEND_API_KEY is missing; skipping outbound email delivery");
      return { sent: false, provider: "console", error: "RESEND_API_KEY is missing" };
    }
    console.log(`[MAILER:DEV] To=${payload.to} | Subject="${payload.subject}"`);
    return { sent: true, provider: "console" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        ...(payload.headers ? { headers: payload.headers } : {}),
      }),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "Unknown error");
      return {
        sent: false,
        provider: "resend",
        error: `HTTP ${res.status}: ${errorText}`,
      };
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { sent: true, provider: "resend", messageId: json.id };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

function resolveAppBaseUrl(): string {
  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/^https?:\/\//, "");
  const raw =
    process.env.NEXTAUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (vercelUrl ? `https://${vercelUrl}` : "https://anlinks.dev");
  return raw.replace(/\/$/, "");
}

/** Sends a localized password reset email with a 1-hour expiry notice. */
export async function sendPasswordResetEmail(
  email: string,
  token: string,
  locale?: Locale | string | null
): Promise<SendEmailResult> {
  const mailLocale = resolveMailLocale(locale);
  const copy = getMailerStrings(mailLocale);
  const baseUrl = resolveAppBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

  const html = wrapMailCard({
    locale: mailLocale,
    title: copy.resetTitle,
    bodyHtml: `<p>${escapeHtml(copy.resetBody)}</p>`,
    ctaUrl: resetUrl,
    ctaLabel: copy.resetCta,
    footerHtml: `<p style="margin:0;">${escapeHtml(copy.resetOutro)}</p>`,
  });

  return sendTransactionalEmail({
    to: email,
    subject: copy.resetSubject,
    html,
    text: `${copy.resetText} ${resetUrl}`,
  });
}

/** Sends a localized email verification message with a 24-hour expiry notice. */
export async function sendVerificationEmail(
  email: string,
  token: string,
  locale?: Locale | string | null
): Promise<SendEmailResult> {
  const mailLocale = resolveMailLocale(locale);
  const copy = getMailerStrings(mailLocale);
  const baseUrl = resolveAppBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const html = wrapMailCard({
    locale: mailLocale,
    title: copy.verifyTitle,
    bodyHtml: `<p>${escapeHtml(copy.verifyBody)}</p>`,
    ctaUrl: verifyUrl,
    ctaLabel: copy.verifyCta,
    footerHtml: `<p style="margin:0;">${escapeHtml(copy.verifyOutro)}</p>`,
  });

  return sendTransactionalEmail({
    to: email,
    subject: copy.verifySubject,
    html,
    text: `${copy.verifyText} ${verifyUrl}`,
  });
}
