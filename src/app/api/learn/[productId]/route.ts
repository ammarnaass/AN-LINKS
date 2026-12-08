import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  verifyAndLoadCoursePortal,
  toggleLessonCompletion,
} from "@/features/courses/server/course-enrollment.service";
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

  const { productId } = await params;
  const token = req.nextUrl.searchParams.get("token");
  const data = await verifyAndLoadCoursePortal(productId, token);
  if (!data) {
    return NextResponse.json({ success: false, error: getPublicApiCopy(resolveApiLocale(req)).courseUnavailable }, { status: 404 });
  }
  return NextResponse.json({ success: true, portal: data });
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
    const msg = err instanceof Error ? err.message : getPublicApiCopy(resolveApiLocale(req)).progressUpdateErr;
    return NextResponse.json({ success: false, error: msg }, { status: 403 });
  }
}
