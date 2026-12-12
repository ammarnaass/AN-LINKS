import { NextRequest, NextResponse } from "next/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { claimCheckoutOutcome, verifyClaimCookie } from "@/features/orders/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const limited = await enforceRateLimitAsync(request, "bio_checkout_claim", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  try {
    const t = getPublicApiCopy(resolveApiLocale(request));
    const { username } = await params;
    const body = await request.json().catch(() => ({}));
    const ref = typeof body.ref === "string" ? body.ref.trim() : "";
    const kind = body.kind === "booking" ? "booking" : "order";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!ref) {
      return NextResponse.json({ success: false, error: t.txRefRequired }, { status: 400 });
    }

    const cookieMatch = verifyClaimCookie(request.cookies.get("anlinks_claim_sig")?.value, ref);
    const result = await claimCheckoutOutcome({
      username,
      ref,
      kind,
      email,
      cookieMatch,
      copy: t,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Claim checkout error:", err);
    return NextResponse.json(
      { success: false, error: getPublicApiCopy(resolveApiLocale(request)).claimVerifyErr },
      { status: 500 }
    );
  }
}
