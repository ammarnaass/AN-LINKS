import { NextRequest, NextResponse } from "next/server";
import { subscribePlatformFooterNewsletter } from "@/features/newsletter/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const limited = await enforceRateLimitAsync(req, "newsletter_footer", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const rawEmail = body.email;
    const name = body.name;

    if (!rawEmail || typeof rawEmail !== "string") {
      return NextResponse.json({ success: false, error: t.emailReq }, { status: 400 });
    }

    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json({ success: false, error: t.emailInvalid }, { status: 400 });
    }

    const { configured } = await subscribePlatformFooterNewsletter(cleanEmail, name);
    if (!configured) {
      return NextResponse.json({ success: false, error: t.newsletterUnconfigured }, { status: 503 });
    }

    return NextResponse.json({ success: true, message: t.newsletterJoinedOk });
  } catch (error) {
    return safeApiErrorResponse(error, t.newsletterJoinErr, 500, "Newsletter subscribe error");
  }
}
