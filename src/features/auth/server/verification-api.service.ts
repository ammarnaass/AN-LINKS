import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";
import { getServerAuthStatus } from "./session-guard";
import {
  createAndSendVerificationToken,
  verifyEmailToken,
} from "./email-verification.service";

type AuthApiCopy = ReturnType<typeof getAuthApiCopy>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface VerificationApiOutcome {
  status: number;
  payload: unknown;
}

/** Validate and consume an email verification token for the HTTP route. */
export async function verifyEmailForRequest(params: {
  body: unknown;
  t: AuthApiCopy;
}): Promise<VerificationApiOutcome> {
  const { body, t } = params;
  if (!body || typeof body !== "object") {
    return { status: 400, payload: { success: false, error: t.invalidPayload } };
  }
  const token = typeof (body as { token?: unknown }).token === "string"
    ? (body as { token: string }).token
    : "";
  if (!token.trim()) {
    return { status: 400, payload: { success: false, error: t.verifyTokenReq } };
  }
  const result = await verifyEmailToken(token);
  if (!result.ok) {
    return { status: 400, payload: { success: false, error: result.error || t.verifyEmailErr } };
  }
  return { status: 200, payload: { success: true, message: t.verifyEmailOk } };
}

/** Resolve the verification target email from an authenticated session or request body. */
export async function resolveResendVerificationEmail(rawBodyEmail: string): Promise<string> {
  const auth = await getServerAuthStatus();
  const sessionEmail = auth.isAuthenticated ? auth.user?.email?.trim() || "" : "";
  const candidateEmail = sessionEmail || rawBodyEmail;
  if (!candidateEmail || !EMAIL_REGEX.test(candidateEmail)) return "";
  return candidateEmail.toLowerCase();
}

/** Re-issue a verification token and return the localized resend response payload. */
export async function resendVerificationForEmail(params: {
  cleanEmail: string;
  reqLocale: Locale;
  t: AuthApiCopy;
}): Promise<VerificationApiOutcome> {
  const { cleanEmail, reqLocale, t } = params;
  const result = await createAndSendVerificationToken(cleanEmail, reqLocale);
  if (!result.sent && result.error) {
    return { status: 503, payload: { success: false, error: t.resendSendErr } };
  }
  return { status: 200, payload: { success: true, message: t.resendSentOk } };
}
