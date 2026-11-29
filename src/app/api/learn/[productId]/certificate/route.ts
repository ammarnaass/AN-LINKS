import { NextRequest, NextResponse } from "next/server";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));
    const cert = await issueCourseCertificate(
      productId,
      String(body.token || ""),
      typeof body.studentName === "string" ? body.studentName : undefined
    );
    return NextResponse.json({
      success: true,
      certificate: cert,
      verifyUrl: `/certificates/${encodeURIComponent(cert.certificateCode)}`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "تعذر إصدار الشهادة";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
