import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/shared/lib/password";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";

export async function GET() {
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const recentRequest = await prisma.securityAuditLog.findFirst({
      where: {
        userId: auth.user.id,
        eventType: "ACCOUNT_DELETION_REQUESTED",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    return NextResponse.json({
      success: true,
      pending: Boolean(recentRequest),
      requestedAt: recentRequest?.createdAt?.toISOString() ?? null,
    });
  } catch {
    return NextResponse.json({ success: false, error: "تعذر جلب حالة الطلب" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const rateLimit = await enforceRateLimitAsync(req, "account_delete_request", {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const userLimited = await enforceRateLimitAsync(
      req,
      "account_delete_request_user",
      { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
      auth.user.id
    );
    if (userLimited) return userLimited;

    const body = await req.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        passwordHash: true,
        twoFactorAuth: { select: { isEnabled: true } },
      },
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
      const passwordOk = await verifyPassword(currentPassword, user.passwordHash);
      if (!passwordOk) {
        return NextResponse.json(
          { success: false, error: "كلمة المرور الحالية غير صحيحة" },
          { status: 403 }
        );
      }
    } else if (user.twoFactorAuth?.isEnabled) {
      const codeOk = await verifyTwoFactorCodeOrBackup(user.id, currentPassword);
      if (!codeOk) {
        return NextResponse.json(
          { success: false, error: "يرجى إدخال رمز التحقق الثنائي (2FA) لتأكيد حذف الحساب" },
          { status: 403 }
        );
      }
    } else if (currentPassword.trim().toLowerCase() !== user.username.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: "يرجى كتابة اسم المستخدم الخاص بك للتأكيد قبل حذف الحساب" },
        { status: 400 }
      );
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
