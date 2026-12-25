import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  normalizeForgotPasswordEmail,
  requestPasswordResetForEmail,
} from "@/features/auth/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function POST(request: NextRequest) {
  try {
    const limited = await enforceRateLimitAsync(request, "forgot_password", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const reqLocale = resolveApiLocale(request, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getAuthApiCopy(reqLocale);
    const cleanEmail = normalizeForgotPasswordEmail(body?.email);
    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: t.invalidEmail }, { status: 400 });
    }

    const emailLimited = await enforceRateLimitAsync(
      request,
      "forgot_password_email",
      { maxAttempts: 3, windowMs: 15 * 60 * 1000 },
      cleanEmail
    );
    if (emailLimited) return emailLimited;

    const outcome = await requestPasswordResetForEmail({ cleanEmail, reqLocale, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Forgot password API error:", error);
    return NextResponse.json(
      { success: false, error: getAuthApiCopy(resolveApiLocale(request)).unexpectedErr },
      { status: 500 }
    );
  }
}
