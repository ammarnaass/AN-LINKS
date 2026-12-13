import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { unlockDigitalMediaAccess } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimitAsync(req, "bio_unlock_media", {
    maxAttempts: 25,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const body = await req.json().catch(() => ({}));
    const { productId, token, orderId, email } = body;

    if (!productId) {
      return NextResponse.json({ success: false, error: t.mediaIdReq }, { status: 400 });
    }

    const result = await unlockDigitalMediaAccess({ productId, token, orderId, email, copy: t });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error: unknown) {
    console.error("Unlock media error:", error);
    return NextResponse.json({ success: false, error: t.accessVerifyErr }, { status: 500 });
  }
}
