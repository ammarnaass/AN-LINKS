import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  verifyAndLoadCoursePortal,
  toggleLessonCompletion,
} from "@/features/courses/server";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "course_portal_get", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const locale = resolveApiLocale(req);
  const t = getPublicApiCopy(locale);

  try {
    const { productId } = await params;
    const token = req.nextUrl.searchParams.get("token");
    const data = await verifyAndLoadCoursePortal(productId, token);
    if (!data) {
      return NextResponse.json({ success: false, error: t.courseUnavailable }, { status: 404 });
    }
    return NextResponse.json({ success: true, portal: data });
  } catch (error) {
    return safeApiErrorResponse(error, t.courseUnavailable, 500, "Course portal GET error", locale);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "course_progress_post", {
    maxAttempts: 40,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const locale = resolveApiLocale(req);
  const t = getPublicApiCopy(locale);

  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));
    const updated = await toggleLessonCompletion(
      productId,
      String(body.token || ""),
      String(body.lessonId || ""),
      Boolean(body.completed ?? true)
    );
    return NextResponse.json({ success: true, completedLessonIds: updated.completedLessonIds });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.progressUpdateErr, 403, "Course progress POST error", locale);
  }
}
