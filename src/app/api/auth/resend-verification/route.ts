import { NextRequest, NextResponse } from "next/server";
import {
  resendVerificationForEmail,
  resolveResendVerificationEmail,
} from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

/**
 * Re-issues a 24-hour email verification token for an authenticated user or a provided email
 * without leaking whether the email address exists in the system.
 */
export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const limited = await enforceRateLimitAsync(request, "resend_verification", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const reqLocale = resolveApiLocale(request, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getAuthApiCopy(reqLocale);
    const rawBodyEmail = typeof body?.email === "string" ? body.email.trim() : "";

    const cleanEmail = await resolveResendVerificationEmail(rawBodyEmail);
    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: t.invalidEmail }, { status: 400 });
    }

    const emailLimited = await enforceRateLimitAsync(
      request,
      "resend_verification_email",
      { maxAttempts: 3, windowMs: 15 * 60 * 1000 },
      cleanEmail
    );
    if (emailLimited) return emailLimited;

    const outcome = await resendVerificationForEmail({ cleanEmail, reqLocale, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Resend verification API error:", error);
    return NextResponse.json(
      { success: false, error: getAuthApiCopy(resolveApiLocale(request)).unexpectedErr },
      { status: 500 }
    );
  }
}
