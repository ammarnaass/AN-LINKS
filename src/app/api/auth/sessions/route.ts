import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { getUserActiveSessions, refreshSessionMetadata } from "@/features/auth/server/session.service";
import { getClientIp } from "@/shared/lib/rate-limiter";

export async function GET(request: NextRequest) {
  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const currentToken = authStatus.sessionToken ?? undefined;
    const ip = getClientIp(request);
    const userAgent = request.headers.get("user-agent");

    if (currentToken) {
      await refreshSessionMetadata(currentToken, ip, userAgent);
    }

    const sessions = await getUserActiveSessions(authStatus.user.id, currentToken);
    return NextResponse.json({ success: true, sessions });
  } catch (error) {
    console.error("Get user sessions error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب الجلسات النشطة" }, { status: 500 });
  }
}

