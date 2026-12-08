import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  fetchSocialCounter,
  SupportedSocialPlatform,
} from "@/features/bio/services/social-counter.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

const VALID_PLATFORMS = new Set<SupportedSocialPlatform>([
  "youtube",
  "github",
  "twitter",
  "x",
  "tiktok",
  "instagram",
]);

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimitAsync(req, "bio_social_counter", {
    maxAttempts: 30,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { searchParams } = new URL(req.url);
    const platform = searchParams.get("platform")?.toLowerCase() as SupportedSocialPlatform;
    const handle = searchParams.get("handle");

    if (!platform || !VALID_PLATFORMS.has(platform)) {
      return NextResponse.json(
        {
          success: false,
          error: t.unsupportedPlatform,
        },
        { status: 400 }
      );
    }

    if (!handle || handle.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: t.handleReq },
        { status: 400 }
      );
    }

    const result = await fetchSocialCounter(platform, handle);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.counterFetchErr, 500, "Social counter GET error");
  }
}
