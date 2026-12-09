import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getAuthApiCopy(resolveApiLocale(request));

  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json(
        { success: false, error: t.unauthorized },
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
        { success: false, error: t.sessionTokenMissing },
        { status: 400 }
      );
    }

    const count = await revokeAllOtherSessions(authStatus.user.id, currentToken);
    return NextResponse.json({
      success: true,
      message: t.sessionsRevokedCount(count),
      revokedCount: count,
    });
  } catch (error) {
    console.error("Revoke other sessions error:", error);
    return NextResponse.json(
      { success: false, error: t.sessionsRevokeOthersErr },
      { status: 500 }
    );
  }
}
