import { NextRequest, NextResponse } from "next/server";
import { getBioReportErrorMessage, submitBioReportRequest } from "@/features/bio/server";
import { truncateIp } from "@/shared/utils/bot-detector";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

export async function POST(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  try {
    const limited = await enforceRateLimitAsync(request, "reports_submit", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const outcome = await submitBioReportRequest({
      body,
      reqLocale,
      reporterIp: truncateIp(getClientIp(request)),
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Report submission error:", error);
    return NextResponse.json(
      { success: false, error: getBioReportErrorMessage(reqLocale) },
      { status: 500 }
    );
  }
}
