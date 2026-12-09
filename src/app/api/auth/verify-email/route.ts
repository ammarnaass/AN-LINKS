import { NextRequest, NextResponse } from "next/server";
import { verifyEmailToken } from "@/features/auth/services/email-verification.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

/**
 * Safe GET handler: redirects to the interactive /verify-email page without consuming
 * the single-use token, protecting against email link-prefetch scanners.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() || "";
  const target = new URL("/verify-email", request.url);
  if (token) {
    target.searchParams.set("token", token);
  }
  return NextResponse.redirect(target, 307);
}

/**
 * Consumes a single-use email verification token and marks the user's email as verified.
 */
export async function POST(request: NextRequest) {
  const t = getAuthApiCopy(resolveApiLocale(request));
  try {
    const limited = await enforceRateLimitAsync(request, "verify_email", {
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
    if (!token.trim()) {
      return NextResponse.json(
        { success: false, error: t.verifyTokenReq },
        { status: 400 }
      );
    }

    const result = await verifyEmailToken(token);
    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error || t.verifyEmailErr },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: t.verifyEmailOk,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify email API error:", error);
    return NextResponse.json(
      { success: false, error: t.unexpectedErr },
      { status: 500 }
    );
  }
}
