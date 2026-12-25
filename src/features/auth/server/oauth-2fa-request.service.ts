import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import type { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";
import { isSecureCookieEnvironment } from "./auth-constants";
import { resolveAuthSecret } from "./auth-secret";
import {
  executeOAuth2faVerification,
  revokeOAuthSessionRecord,
} from "./oauth-2fa-verify.service";

type AuthApiCopy = ReturnType<typeof getAuthApiCopy>;

export interface OAuth2faSessionUser {
  id?: string;
  sessionToken?: string;
  revoked?: boolean;
}

export interface OAuth2faVerifyOutcome {
  status: number;
  body: Record<string, unknown>;
  proof?: string;
}

/** Read the JWT payload for the pending OAuth 2FA login session. */
export async function getOAuth2faSessionUser(request: NextRequest): Promise<OAuth2faSessionUser | null> {
  const token = await getToken({
    req: request,
    secret: resolveAuthSecret() || undefined,
    secureCookie: isSecureCookieEnvironment(),
  });
  return token as OAuth2faSessionUser | null;
}

/** Validate the submitted TOTP code and execute OAuth 2FA verification with injected settings callbacks. */
export async function verifyOAuth2faRequest(params: {
  userId: string;
  sessionToken: string;
  body: unknown;
  ip: string;
  userAgent: string | undefined;
  t: AuthApiCopy;
  verifyCode: (userId: string, code: string) => Promise<boolean>;
  logEvent: (
    userId: string,
    action: "2FA_FAILED" | "LOGIN",
    ip?: string,
    ua?: string,
    metadata?: Record<string, unknown>
  ) => Promise<void>;
}): Promise<OAuth2faVerifyOutcome> {
  const { userId, sessionToken, body, ip, userAgent, t, verifyCode, logEvent } = params;
  const totpCode = typeof (body as { totpCode?: unknown })?.totpCode === "string"
    ? ((body as { totpCode: string }).totpCode).trim()
    : "";
  if (!totpCode) {
    return { status: 400, body: { success: false, error: t.oauth2faCodeReq } };
  }

  const result = await executeOAuth2faVerification({
    userId,
    sessionToken,
    totpCode,
    ip,
    userAgent,
    verifyCode,
    logEvent,
    copy: t,
  });
  return result;
}

/** Revoke the pending OAuth session record and clear the 2FA proof cookie config. */
export async function clearOAuth2faSession(request: NextRequest): Promise<void> {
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
}

export function getOAuth2faClearedCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureCookieEnvironment(),
    path: "/",
    maxAge: 0,
  };
}

export function getOAuth2faProofCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureCookieEnvironment(),
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  };
}


