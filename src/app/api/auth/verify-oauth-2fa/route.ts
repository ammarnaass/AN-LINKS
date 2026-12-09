import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { prisma } from "@/shared/db";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { OAUTH_2FA_COOKIE, signOAuth2faProof } from "@/features/auth/server/oauth-2fa.service";
import { isSecureCookieEnvironment } from "@/features/auth/server/auth-constants";
import { checkRateLimitAsync, enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { logSecurityEvent } from "@/features/settings/server/security.service";
import { markSessionRevokedInEdge } from "@/features/auth/server/session-revocation.service";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getAuthApiCopy(resolveApiLocale(request));

  const ipLimited = await enforceRateLimitAsync(request, "oauth_2fa_verify", {
    maxAttempts: 8,
    windowMs: 5 * 60 * 1000,
  });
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
      {
        maxAttempts: 8,
        windowMs: 5 * 60 * 1000,
      },
      user.id
    );
    if (userLimited) return userLimited;

    const [dbUser, dbSession] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { isSuspended: true, twoFactorAuth: { select: { isEnabled: true } } },
      }),
      prisma.userSession.findUnique({
        where: { sessionToken: user.sessionToken },
        select: { isActive: true, expiresAt: true },
      }),
    ]);
    const expired = dbSession?.expiresAt ? dbSession.expiresAt < new Date() : false;
    if (!dbUser || dbUser.isSuspended || !dbSession?.isActive || expired) {
      return NextResponse.json({ success: false, error: t.oauthSuspendedOrExpired }, { status: 401 });
    }

    if (!dbUser.twoFactorAuth?.isEnabled) {
      return NextResponse.json({ success: false, error: t.oauth2faNotEnabled }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const totpCode = typeof body.totpCode === "string" ? body.totpCode.trim() : "";
    if (!totpCode) {
      return NextResponse.json({ success: false, error: t.oauth2faCodeReq }, { status: 400 });
    }

    const ip = getClientIp(request);
    const ua = request.headers.get("user-agent") || undefined;
    const isValid = await verifyTwoFactorCodeOrBackup(user.id, totpCode);
    if (!isValid) {
      await logSecurityEvent(user.id, "2FA_FAILED", ip, ua).catch(() => {});
      const sessionFailBudget = await checkRateLimitAsync(`oauth_2fa_sess_fail:${user.sessionToken}`, {
        maxAttempts: 4,
        windowMs: 30 * 60 * 1000,
      });
      if (!sessionFailBudget.allowed) {
        await prisma.userSession
          ?.updateMany?.({
            where: { sessionToken: user.sessionToken, isActive: true },
            data: { isActive: false },
          })
          .catch(() => {});
        await markSessionRevokedInEdge(user.sessionToken).catch(() => {});
        return NextResponse.json(
          { success: false, error: t.oauth2faRateLimited },
          { status: 401 }
        );
      }
      return NextResponse.json({ success: false, error: t.oauth2faBadCode }, { status: 403 });
    }

    const proof = signOAuth2faProof(user.id, user.sessionToken);
    if (!proof) {
      console.error("[OAuth2FA] Missing auth signing secret; refusing to issue empty 2FA proof");
      return NextResponse.json({ success: false, error: t.authConfigErr }, { status: 500 });
    }

    await logSecurityEvent(user.id, "LOGIN", ip, ua, { provider: "oauth_2fa" }).catch(() => {});
    const isHttps = isSecureCookieEnvironment();
    const res = NextResponse.json({ success: true });
    res.cookies.set(OAUTH_2FA_COOKIE, proof, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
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
    if (sessionToken) {
      await prisma.userSession
        ?.updateMany?.({
          where: { sessionToken, isActive: true },
          data: { isActive: false },
        })
        .catch(() => {});
      await markSessionRevokedInEdge(sessionToken).catch(() => {});
    }
  } catch {
    // Clear cookie regardless
  }

  const isHttps = isSecureCookieEnvironment();
  const res = NextResponse.json({ success: true });
  res.cookies.set(OAUTH_2FA_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return res;
}
