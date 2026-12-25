import { NextResponse } from "next/server";
import {
  OAUTH_2FA_COOKIE,
  SESSION_COOKIE_PREFIXES,
  isSecureCookieEnvironment,
} from "./auth-constants";

function isSessionTokenCookie(setCookieHeader: string): boolean {
  const eqIdx = setCookieHeader.indexOf("=");
  if (eqIdx <= 0) return false;
  const name = setCookieHeader.slice(0, eqIdx).trim();
  return SESSION_COOKIE_PREFIXES.some(
    (prefix) => name === prefix || name.startsWith(`${prefix}.`)
  );
}

function stripPersistenceFromSessionCookie(setCookieHeader: string): string {
  if (!isSessionTokenCookie(setCookieHeader)) return setCookieHeader;
  const [nameValue, ...attrs] = setCookieHeader.split(";");
  if (!nameValue) return setCookieHeader;
  const eqIdx = nameValue.indexOf("=");
  const value = eqIdx >= 0 ? nameValue.slice(eqIdx + 1).trim() : "";
  if (!value) return setCookieHeader;
  if (attrs.some((attr) => attr.trim().toLowerCase() === "max-age=0")) {
    return setCookieHeader;
  }
  const sessionAttrs = attrs.filter((attr) => {
    const lower = attr.trim().toLowerCase();
    return !lower.startsWith("max-age=") && !lower.startsWith("expires=");
  });
  return [nameValue, ...sessionAttrs].join(";");
}

function copyHeadersWithCookies(source: Headers, cookies: string[]): Headers {
  const headers = new Headers();
  source.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") {
      headers.append(key, value);
    }
  });
  for (const cookie of cookies) {
    headers.append("set-cookie", cookie);
  }
  return headers;
}

function readSetCookies(res: Response): string[] {
  if (typeof res.headers.getSetCookie === "function") {
    return res.headers.getSetCookie();
  }
  return res.headers.get("set-cookie") ? [res.headers.get("set-cookie")!] : [];
}

/** Rewrites NextAuth response session cookies to honor rememberMe=false and clears 2FA cookie on sign-out. */
export function applyNextAuthCookiePolicies(
  res: Response,
  flags: { shouldStripPersistence: boolean; isSignOut: boolean }
): NextResponse {
  const existingCookies = readSetCookies(res);
  const updatedCookies = flags.shouldStripPersistence
    ? existingCookies.map(stripPersistenceFromSessionCookie)
    : [...existingCookies];

  if (flags.isSignOut) {
    const secureFlag = isSecureCookieEnvironment() ? "; Secure" : "";
    updatedCookies.push(
      `${OAUTH_2FA_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag}`
    );
  }

  return new NextResponse(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: copyHeadersWithCookies(res.headers, updatedCookies),
  });
}
