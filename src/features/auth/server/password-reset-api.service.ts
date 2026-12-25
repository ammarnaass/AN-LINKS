import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";
import { createPasswordResetToken, verifyAndResetPassword } from "./password-reset.service";

type AuthApiCopy = ReturnType<typeof getAuthApiCopy>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthApiOutcome {
  status: number;
  payload: unknown;
}

/** Normalize a forgot-password email input, returning null when invalid. */
export function normalizeForgotPasswordEmail(rawEmail: unknown): string | null {
  if (!rawEmail || typeof rawEmail !== "string" || !EMAIL_REGEX.test(rawEmail.trim())) {
    return null;
  }
  return rawEmail.toLowerCase().trim();
}

/** Issue a password reset token and return the localized forgot-password response payload. */
export async function requestPasswordResetForEmail(params: {
  cleanEmail: string;
  reqLocale: Locale;
  t: AuthApiCopy;
}): Promise<AuthApiOutcome> {
  const { cleanEmail, reqLocale, t } = params;
  const result = await createPasswordResetToken(cleanEmail, reqLocale);
  if (!result.ok) {
    return { status: 503, payload: { success: false, error: t.forgotSendErr } };
  }
  return {
    status: 200,
    payload: {
      success: true,
      message: t.forgotSentOk,
      resetToken:
        process.env.EXPOSE_DEV_RESET_TOKEN === "true" && process.env.NODE_ENV !== "production"
          ? result.token
          : undefined,
    },
  };
}

/** Validate reset-password payload and verify/consume the reset token. */
export async function resetPasswordForRequest(params: {
  body: unknown;
  t: AuthApiCopy;
}): Promise<AuthApiOutcome> {
  const { body, t } = params;
  if (!body || typeof body !== "object") {
    return { status: 400, payload: { success: false, error: t.invalidPayload } };
  }
  const { token, newPassword } = body as { token?: unknown; newPassword?: unknown };
  const rawToken = typeof token === "string" ? token : "";
  const rawPassword = typeof newPassword === "string" ? newPassword : "";
  if (!rawToken.trim() || !rawPassword) {
    return { status: 400, payload: { success: false, error: t.resetTokenPassReq } };
  }
  const result = await verifyAndResetPassword(rawToken, rawPassword);
  if (!result.ok) {
    return { status: 400, payload: { success: false, error: result.error || t.resetFailErr } };
  }
  return { status: 200, payload: { success: true, message: t.resetOk } };
}
