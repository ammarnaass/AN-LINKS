import { NextRequest, NextResponse } from "next/server";
import { createPasswordResetToken } from "@/features/auth/services/password-reset.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const limited = await enforceRateLimitAsync(request, "forgot_password", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const email = body?.email;

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال بريد إلكتروني صالح" },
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

    const reqLocale = resolveApiLocale(request, typeof body?.locale === "string" ? body.locale : undefined);
    const result = await createPasswordResetToken(cleanEmail, reqLocale);
    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: "تعذر إرسال رسالة استعادة كلمة المرور حالياً. يرجى المحاولة لاحقاً.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "إذا كان هذا البريد مسجلاً لدينا، فستصلك تعليمات استعادة كلمة المرور خلال لحظات.",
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
      { success: false, error: "حدث خطأ غير متوقع. يرجى المحاولة لاحقاً." },
      { status: 500 }
    );
  }
}
