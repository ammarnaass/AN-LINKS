import { NextRequest, NextResponse } from "next/server";
import { resetPasswordForRequest } from "@/features/auth/server";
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
    const outcome = await resetPasswordForRequest({ body, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Reset password API error:", error);
    return NextResponse.json({ success: false, error: t.unexpectedErr }, { status: 500 });
  }
}
