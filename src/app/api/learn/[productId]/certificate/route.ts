import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "course_certificate_issue", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));
    const rawName = typeof body.studentName === "string" ? body.studentName.trim() : undefined;
    if (rawName && rawName.length > 100) {
      return NextResponse.json(
        { success: false, error: t.certNameMax },
        { status: 400 }
      );
    }

    const cert = await issueCourseCertificate(
      productId,
      String(body.token || ""),
      rawName
    );
    return NextResponse.json({
      success: true,
      certificate: cert,
      verifyUrl: `/certificates/${encodeURIComponent(cert.certificateCode)}`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.certIssueErr;
    const status = msg.includes("صلاحية") || msg.includes("رمز الاشتراك")
      ? 403
      : msg.includes("غير موجودة")
        ? 404
        : 400;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
