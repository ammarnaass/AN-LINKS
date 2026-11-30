import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import {
  getCourseCurriculumForCreator,
  createCourseModule,
  createCourseLesson,
  deleteCourseModule,
} from "@/features/courses/server/course-curriculum.service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  try {
    const { productId } = await params;
    const modules = await getCourseCurriculumForCreator(session.user.id, productId);
    return NextResponse.json({ success: true, modules });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "فشل جلب المنهج" }, { status: 400 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));

    if (body.kind === "lesson" && body.moduleId) {
      const lesson = await createCourseLesson(session.user.id, body.moduleId, {
        ...body,
        expectedProductId: productId,
      });
      return NextResponse.json({ success: true, lesson }, { status: 201 });
    }

    const mod = await createCourseModule(session.user.id, productId, String(body.title || ""));
    return NextResponse.json({ success: true, module: mod }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "فشل إضافة المحتوى" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  try {
    const moduleId = req.nextUrl.searchParams.get("moduleId") || "";
    await deleteCourseModule(session.user.id, moduleId);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "فشل الحذف" }, { status: 400 });
  }
}
