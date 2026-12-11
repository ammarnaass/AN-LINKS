import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { validateUsernameFormat } from "@/features/auth/validators/auth.validator";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

/**
 * Checks whether a public username slug is valid, non-reserved, and available for registration.
 */
export async function GET(request: NextRequest) {
  const locale = resolveApiLocale(request);
  const t = getAuthApiCopy(locale);

  const limited = await enforceRateLimitAsync(request, "auth_check_username", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const rawUsername = request.nextUrl.searchParams.get("username") || "";
  const cleanUsername = rawUsername.trim().toLowerCase();

  const formatError = validateUsernameFormat(cleanUsername, { required: true, locale });
  if (formatError) {
    return NextResponse.json(
      { available: false, reason: formatError },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { username: cleanUsername },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { available: false, reason: t.usernameTaken },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { available: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Check username API error:", error);
    return NextResponse.json(
      { available: false, reason: t.usernameCheckErr },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
