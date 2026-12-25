import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { submitSponsorInquiry } from "@/features/bio/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "sponsor_inquiry", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const { username } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const t = getPublicApiCopy(resolveApiLocale(request));

    const outcome = await submitSponsorInquiry({ username, body, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Sponsor inquiry error:", error);
    return NextResponse.json(
      { success: false, error: getPublicApiCopy(resolveApiLocale(request)).sponsorSendErr },
      { status: 500 }
    );
  }
}
