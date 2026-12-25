import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { StorageNotConfiguredError } from "@/shared/lib/storage";
import { LOCALE_COOKIE_NAME } from "@/shared/i18n/constants/locales";
import { resolveRequestLocale } from "@/shared/i18n/utils/accent-contrast";
import { processImageUpload, UPLOAD_MSG } from "@/shared/server/image-upload.service";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveRequestLocale(request.cookies.get(LOCALE_COOKIE_NAME)?.value, request.headers.get("accept-language"));
  const msg = UPLOAD_MSG[locale];

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: msg.auth }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      "image_upload",
      { maxAttempts: 20, windowMs: 10 * 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const formData = await request.formData();
    const outcome = await processImageUpload({
      file: formData.get("file") as File | null,
      rawPurpose: request.nextUrl.searchParams.get("purpose"),
      msg,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Upload error:", error);
    if (error instanceof StorageNotConfiguredError) {
      return NextResponse.json(
        { success: false, error: msg.storageUnavailable },
        { status: 503 }
      );
    }
    return NextResponse.json({ success: false, error: msg.failed }, { status: 500 });
  }
}
