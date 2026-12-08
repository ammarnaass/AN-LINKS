import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { sendBuyerLibraryRecoveryEmail } from "@/features/orders/server/buyer-library.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const limited = await enforceRateLimitAsync(request, "library_recovery", {
      maxAttempts: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const reqLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : undefined);
    const t = getPublicApiCopy(reqLocale);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: t.invalidEmailReq },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
    await sendBuyerLibraryRecoveryEmail(email, baseUrl, reqLocale);

    return NextResponse.json({
      success: true,
      message: t.recoverySentMsg,
    });
  } catch (error) {
    console.error("Buyer library request error:", error);
    return NextResponse.json({ success: false, error: getPublicApiCopy(resolveApiLocale(request)).recoverySendErr }, { status: 500 });
  }
}
