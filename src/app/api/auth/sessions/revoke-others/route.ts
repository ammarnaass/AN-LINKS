import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";

export async function POST() {
  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json(
        { success: false, error: "غير مصرح" },
        { status: 401 }
      );
    }

    const currentToken = authStatus.sessionToken;
    if (!currentToken) {
      return NextResponse.json(
        { success: false, error: "رمز الجلسة غير متوفر" },
        { status: 400 }
      );
    }

    const count = await revokeAllOtherSessions(authStatus.user.id, currentToken);
    return NextResponse.json({
      success: true,
      message: `تم إنهاء ${count} جلسة أخرى بنجاح`,
      revokedCount: count,
    });
  } catch (error) {
    console.error("Revoke other sessions error:", error);
    return NextResponse.json(
      { success: false, error: "فشل إنهاء الجلسات الأخرى" },
      { status: 500 }
    );
  }
}
