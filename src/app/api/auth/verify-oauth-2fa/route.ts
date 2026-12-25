import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_2FA_COOKIE,
  clearOAuth2faSession,
  getOAuth2faClearedCookieOptions,
  getOAuth2faProofCookieOptions,
  getOAuth2faSessionUser,
  verifyOAuth2faRequest,
} from "@/features/auth/server";
import { logSecurityEvent, verifyTwoFactorCodeOrBackup } from "@/features/settings/server";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getAuthApiCopy(resolveApiLocale(request));

  const ipLimited = await enforceRateLimitAsync(request, "oauth_2fa_verify", { maxAttempts: 8, windowMs: 5 * 60 * 1000 });
  if (ipLimited) return ipLimited;

  try {
    const user = await getOAuth2faSessionUser(request);
    if (!user?.id || !user?.sessionToken || user.revoked) {
      return NextResponse.json({ success: false, error: t.oauthSessionInvalid }, { status: 401 });
    }

    const userLimited = await enforceRateLimitAsync(
      request,
      "oauth_2fa_user",
      { maxAttempts: 8, windowMs: 5 * 60 * 1000 },
      user.id
    );
    if (userLimited) return userLimited;

    const body = await request.json().catch(() => ({}));
    const result = await verifyOAuth2faRequest({
      userId: user.id,
      sessionToken: user.sessionToken,
      body,
      ip: getClientIp(request),
      userAgent: request.headers.get("user-agent") || undefined,
      t,
      verifyCode: verifyTwoFactorCodeOrBackup,
      logEvent: logSecurityEvent,
    });
    if (!result.proof) {
      return NextResponse.json(result.body, { status: result.status });
    }

    const res = NextResponse.json({ success: true });
    res.cookies.set(OAUTH_2FA_COOKIE, result.proof, getOAuth2faProofCookieOptions());
    return res;
  } catch (error) {
    console.error("OAuth 2FA verification error:", error);
    return NextResponse.json({ success: false, error: t.oauth2faErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  await clearOAuth2faSession(request);
  const res = NextResponse.json({ success: true });
  res.cookies.set(OAUTH_2FA_COOKIE, "", getOAuth2faClearedCookieOptions());
  return res;
}
