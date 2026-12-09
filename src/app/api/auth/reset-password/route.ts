import { NextRequest, NextResponse } from "next/server";
import { verifyAndResetPassword } from "@/features/auth/services/password-reset.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function POST(request: NextRequest) {
  const t = getAuthApiCopy(resolveApiLocale(request));
  try {
    const limited = await enforceRateLimitAsync(request, "reset_password", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: t.invalidPayload },
        { status: 400 }
      );
    }

    const token = typeof body.token === "string" ? body.token : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!token.trim() || !newPassword) {
      return NextResponse.json(
        { success: false, error: t.resetTokenPassReq },
        { status: 400 }
      );
    }

    const result = await verifyAndResetPassword(token, newPassword);

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error || t.resetFailErr },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: t.resetOk,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Reset password API error:", error);
    return NextResponse.json(
      { success: false, error: t.unexpectedErr },
      { status: 500 }
    );
  }
}
