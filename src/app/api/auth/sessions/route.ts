import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { getUserActiveSessions, refreshSessionMetadata } from "@/features/auth/server/session.service";
import { getClientIp } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function GET(request: NextRequest) {
  const t = getAuthApiCopy(resolveApiLocale(request));
  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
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
    return NextResponse.json({ success: false, error: t.sessionsFetchErr }, { status: 500 });
  }
}

