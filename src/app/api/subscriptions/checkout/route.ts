import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  UnavailableBillingCycleError,
  executeSubscriptionCheckout,
  type SubscriptionCheckoutBody,
} from "@/features/subscriptions/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: copy.checkoutAuth }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      "subscription_checkout",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body: SubscriptionCheckoutBody | null = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, error: copy.checkoutBodyInvalid }, { status: 400 });
    }

    const result = await executeSubscriptionCheckout({
      userId: session.user.id,
      userEmail: session.user.email,
      reqOrigin: request.nextUrl.origin || "",
      reqLocale,
      body,
    });
    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    if (error instanceof UnavailableBillingCycleError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error("Error creating checkout session:", error);
    return NextResponse.json({ success: false, error: copy.checkoutCreateErr }, { status: 500 });
  }
}
