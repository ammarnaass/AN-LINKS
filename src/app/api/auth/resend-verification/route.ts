import { NextRequest, NextResponse } from "next/server";
import { createAndSendVerificationToken } from "@/features/auth/services/email-verification.service";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    const rawBodyEmail = typeof body?.email === "string" ? body.email.trim() : "";

    const auth = await getServerAuthStatus();
    const sessionEmail = auth.isAuthenticated ? auth.user?.email?.trim() || "" : "";
    const candidateEmail = sessionEmail || rawBodyEmail;

    if (!candidateEmail || !EMAIL_REGEX.test(candidateEmail)) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال بريد إلكتروني صالح" },
        { status: 400 }
      );
    }

    const cleanEmail = candidateEmail.toLowerCase();
    const emailLimited = await enforceRateLimitAsync(
      request,
      "resend_verification_email",
      { maxAttempts: 3, windowMs: 15 * 60 * 1000 },
      cleanEmail
    );
    if (emailLimited) return emailLimited;

    const reqLocale = resolveApiLocale(request, typeof body?.locale === "string" ? body.locale : undefined);
    const result = await createAndSendVerificationToken(cleanEmail, reqLocale);
    if (!result.sent && result.error) {
      return NextResponse.json(
        { success: false, error: "تعذر إرسال رابط التفعيل حالياً. يرجى المحاولة لاحقاً." },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "إذا كان هذا البريد مسجلاً وغير مؤكد، فسيصلك رابط التفعيل خلال لحظات.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Resend verification API error:", error);
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع. يرجى المحاولة لاحقاً." },
      { status: 500 }
    );
  }
}
