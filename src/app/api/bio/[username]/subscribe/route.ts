import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  subscribeToBioNewsletter,
  type BioSubscriptionBody,
} from "@/features/bio/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_subscribe", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as BioSubscriptionBody;
    const reqLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : null);
    const t = getPublicApiCopy(reqLocale);
    const { username } = await params;

    const outcome = await subscribeToBioNewsletter({
      username,
      body,
      reqLocale,
      reqOrigin: request.nextUrl?.origin || new URL(request.url).origin,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Newsletter subscription error:", error);
    return NextResponse.json(
      { success: false, error: getPublicApiCopy(resolveApiLocale(request)).subscribeErr },
      { status: 500 }
    );
  }
}
