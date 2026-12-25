import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { verifyPublicLinkPin } from "@/features/bio/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

/**
 * Verifies a link's PIN code server-side without exposing the raw PIN in public HTML.
 */
export async function POST(request: NextRequest) {
  const t = getPublicApiCopy(resolveApiLocale(request));
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const linkId = typeof body.linkId === "string" ? body.linkId.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!linkId) {
      return NextResponse.json({ success: false, error: t.linkIdReq }, { status: 400 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      `verify_pin:${linkId}`,
      { maxAttempts: 10, windowMs: 5 * 60 * 1000 }
    );
    if (limited) return limited;

    const outcome = await verifyPublicLinkPin({ linkId, pin, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Verify link PIN error:", error);
    return NextResponse.json(
      { success: false, error: t.pinVerifyErr },
      { status: 500 }
    );
  }
}
