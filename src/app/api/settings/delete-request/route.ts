import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, username: true },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: "الحساب غير موجود" }, { status: 404 });
    }

    const recentRequest = await prisma.securityAuditLog.findFirst({
      where: {
        userId: user.id,
        eventType: "ACCOUNT_DELETION_REQUESTED",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true },
    });

    if (!recentRequest) {
      await prisma.securityAuditLog.create({
        data: {
          userId: user.id,
          eventType: "ACCOUNT_DELETION_REQUESTED",
          details: {
            username: user.username,
            email: user.email,
            requestedAt: new Date().toISOString(),
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "تم تسجيل طلب حذف الحساب لدى فريق الأمان بنجاح. ستتم المراجعة والتنفيذ خلال 24 ساعة.",
    });
  } catch (err) {
    console.error("Account deletion request error:", err);
    return NextResponse.json(
      { success: false, error: "تعذر تسجيل طلب حذف الحساب حالياً" },
      { status: 500 }
    );
  }
}
