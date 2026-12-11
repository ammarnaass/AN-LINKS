import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { resolveServiceErrorResponse } from "@/shared/lib/service-error";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "course_certificate_issue", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const locale = resolveApiLocale(req);
  const t = getPublicApiCopy(locale);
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
    const resolved = resolveServiceErrorResponse(err, locale, t.certIssueErr, 400);
    return NextResponse.json({ success: false, error: resolved.message }, { status: resolved.status });
  }
}
