import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json(
        { success: false, error: "غير مصرح" },
        { status: 401 }
      );
    }

    const limited = await enforceRateLimitAsync(
      request,
      "auth_sessions_revoke_others",
      { maxAttempts: 5, windowMs: 15 * 60 * 1000 },
      authStatus.user.id
    );
    if (limited) return limited;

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
