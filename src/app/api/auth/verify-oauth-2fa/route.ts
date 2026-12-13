import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  OAUTH_2FA_COOKIE,
  executeOAuth2faVerification,
  isSecureCookieEnvironment,
  resolveAuthSecret,
  revokeOAuthSessionRecord,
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
    const token = await getToken({
      req: request,
      secret: resolveAuthSecret() || undefined,
      secureCookie: isSecureCookieEnvironment(),
    });
    const user = token as { id?: string; sessionToken?: string; revoked?: boolean } | null;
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
    const totpCode = typeof body.totpCode === "string" ? body.totpCode.trim() : "";
    if (!totpCode) {
      return NextResponse.json({ success: false, error: t.oauth2faCodeReq }, { status: 400 });
    }

    const result = await executeOAuth2faVerification({
      userId: user.id,
      sessionToken: user.sessionToken,
      totpCode,
      ip: getClientIp(request),
      userAgent: request.headers.get("user-agent") || undefined,
      verifyCode: verifyTwoFactorCodeOrBackup,
      logEvent: logSecurityEvent,
      copy: t,
    });

    if (!result.proof) {
      return NextResponse.json(result.body, { status: result.status });
    }

    const res = NextResponse.json({ success: true });
    res.cookies.set(OAUTH_2FA_COOKIE, result.proof, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookieEnvironment(),
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch (error) {
    console.error("OAuth 2FA verification error:", error);
    return NextResponse.json({ success: false, error: t.oauth2faErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const token = await getToken({
      req: request,
      secret: resolveAuthSecret() || undefined,
      secureCookie: isSecureCookieEnvironment(),
    });
    const sessionToken = (token as { sessionToken?: string } | null)?.sessionToken;
    if (sessionToken) await revokeOAuthSessionRecord(sessionToken);
  } catch {
    // Clear cookie regardless
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(OAUTH_2FA_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieEnvironment(),
    path: "/",
    maxAge: 0,
  });
  return res;
}
