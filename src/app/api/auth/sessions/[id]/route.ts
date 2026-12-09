import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { revokeUserSession } from "@/features/auth/server/session.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getAuthApiCopy(resolveApiLocale(request));

  try {
    const authStatus = await getServerAuthStatus();
    if (!authStatus.isAuthenticated || !authStatus.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      "auth_session_revoke",
      { maxAttempts: 20, windowMs: 60 * 1000 },
      authStatus.user.id
    );
    if (limited) return limited;

    const { id } = await params;
    const revoked = await revokeUserSession(id, authStatus.user.id);

    if (!revoked) {
      return NextResponse.json({ success: false, error: t.sessionNotFoundOrForbidden }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: t.sessionRevokedOk, id });
  } catch (error) {
    console.error("Revoke user session error:", error);
    return NextResponse.json({ success: false, error: t.sessionRevokeErr }, { status: 500 });
  }
}

