import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";

export async function POST(req: NextRequest) {
  const rateLimit = await enforceRateLimitAsync(req, "account_delete_request", {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, username: true, passwordHash: true },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: "الحساب غير موجود" }, { status: 404 });
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: "يرجى إدخال كلمة المرور الحالية لتأكيد طلب حذف الحساب" },
          { status: 400 }
        );
      }
      const passwordOk = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!passwordOk) {
        return NextResponse.json(
          { success: false, error: "كلمة المرور الحالية غير صحيحة" },
          { status: 403 }
        );
      }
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
