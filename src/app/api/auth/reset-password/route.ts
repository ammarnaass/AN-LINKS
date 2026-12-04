import { NextRequest, NextResponse } from "next/server";
import { verifyAndResetPassword } from "@/features/auth/services/password-reset.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";

export async function POST(request: NextRequest) {
  try {
    const limited = await enforceRateLimitAsync(request, "reset_password", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "صيغة الطلب غير صالحة" },
        { status: 400 }
      );
    }

    const token = typeof body.token === "string" ? body.token : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!token.trim() || !newPassword) {
      return NextResponse.json(
        { success: false, error: "رمز الاستعادة وكلمة المرور الجديدة مطلوبان" },
        { status: 400 }
      );
    }

    const result = await verifyAndResetPassword(token, newPassword);

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error || "فشل تعيين كلمة المرور" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Reset password API error:", error);
    return NextResponse.json(
      { success: false, error: "حدث خطأ غير متوقع. يرجى المحاولة لاحقاً." },
      { status: 500 }
    );
  }
}
