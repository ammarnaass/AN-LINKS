import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getCourseCurriculumForCreator,
  createCourseModule,
  createCourseLesson,
  updateCourseModule,
  updateCourseLesson,
  deleteCourseModule,
  deleteCourseLesson,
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل جلب المنهج";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل إضافة المحتوى";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  try {
    const { productId } = await params;
    const body = await req.json().catch(() => ({}));
    if (body.kind === "lesson" && body.lessonId) {
      const lesson = await updateCourseLesson(session.user.id, String(body.lessonId), {
        ...body,
        expectedProductId: productId,
      });
      return NextResponse.json({ success: true, lesson });
    }
    const mod = await updateCourseModule(session.user.id, String(body.moduleId || ""), {
      title: body.title,
      position: body.position,
      expectedProductId: productId,
    });
    return NextResponse.json({ success: true, module: mod });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل التحديث";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  try {
    const { productId } = await params;
    const lessonId = req.nextUrl.searchParams.get("lessonId")?.trim();
    if (lessonId) {
      await deleteCourseLesson(session.user.id, lessonId, productId);
      return NextResponse.json({ success: true });
    }
    const moduleId = req.nextUrl.searchParams.get("moduleId") || "";
    await deleteCourseModule(session.user.id, moduleId, productId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل الحذف";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
