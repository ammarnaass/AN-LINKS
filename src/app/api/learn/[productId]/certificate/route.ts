import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "course_certificate_issue", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));
    const rawName = typeof body.studentName === "string" ? body.studentName.trim() : undefined;
    if (rawName && rawName.length > 100) {
      return NextResponse.json(
        { success: false, error: "اسم الطالب يجب ألا يتجاوز 100 حرف" },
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
    const msg = err instanceof Error ? err.message : "تعذر إصدار الشهادة";
    const status = msg.includes("صلاحية") || msg.includes("رمز الاشتراك")
      ? 403
      : msg.includes("غير موجودة")
        ? 404
        : 400;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
