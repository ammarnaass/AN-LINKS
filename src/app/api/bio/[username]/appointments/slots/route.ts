import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { getPublicBookingSlots } from "@/features/appointments/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-slots", { maxAttempts: 45, windowMs: 60000 });
  if (rateLimit) return rateLimit;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { username } = await params;
    const { searchParams } = new URL(req.url);
    const result = await getPublicBookingSlots({
      username,
      serviceId: searchParams.get("serviceId"),
      dateStr: searchParams.get("date"),
      copy: t,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Calculate slots error:", error);
    return NextResponse.json({ success: false, error: t.slotsFetchErr }, { status: 500 });
  }
}
