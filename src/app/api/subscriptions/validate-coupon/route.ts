import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { validateCouponForCheckout, type ValidateCouponBody } from "@/features/subscriptions/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(request));

  const limited = await enforceRateLimitAsync(request, "validate_coupon", {
    maxAttempts: 15,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  try {
    let body: ValidateCouponBody;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, valid: false, error: t.couponBodyInvalid },
        { status: 400 }
      );
    }

    const session = await Promise.resolve(getServerSession(authOptions)).catch(() => null);
    const outcome = await validateCouponForCheckout({
      body,
      userId: session?.user?.id || null,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Error validating coupon:", error);
    return NextResponse.json(
      {
        success: false,
        valid: false,
        error: t.couponVerifyErr,
      },
      { status: 500 }
    );
  }
}
