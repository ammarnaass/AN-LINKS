import { NextRequest, NextResponse } from "next/server";
import { createPasswordResetToken } from "@/features/auth/services/password-reset.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    const email = body?.email;

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json(
        { success: false, error: t.invalidEmail },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const emailLimited = await enforceRateLimitAsync(
      request,
      "forgot_password_email",
      {
        maxAttempts: 3,
        windowMs: 15 * 60 * 1000,
      },
      cleanEmail
    );
    if (emailLimited) return emailLimited;

    const result = await createPasswordResetToken(cleanEmail, reqLocale);
    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: t.forgotSendErr,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: t.forgotSentOk,
        resetToken:
          process.env.EXPOSE_DEV_RESET_TOKEN === "true" && process.env.NODE_ENV !== "production"
            ? result.token
            : undefined,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Forgot password API error:", error);
    return NextResponse.json(
      { success: false, error: getAuthApiCopy(resolveApiLocale(request)).unexpectedErr },
      { status: 500 }
    );
  }
}
