import { NextRequest, NextResponse } from "next/server";
import {
  verifyAndLoadCoursePortal,
  toggleLessonCompletion,
} from "@/features/courses/server/course-enrollment.service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const { productId } = await params;
  const token = req.nextUrl.searchParams.get("token");
  const data = await verifyAndLoadCoursePortal(productId, token);
  if (!data) {
    return NextResponse.json({ success: false, error: "الدورة غير موجودة" }, { status: 404 });
  }
  return NextResponse.json({ success: true, portal: data });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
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
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "تعذر تحديث التقدم" }, { status: 403 });
  }
}
