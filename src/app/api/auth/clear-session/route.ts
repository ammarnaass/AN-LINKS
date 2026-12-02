import { NextRequest, NextResponse } from "next/server";
import { OAUTH_2FA_COOKIE } from "@/features/auth/server/auth-constants";
import { sanitizeCallbackUrl } from "@/features/auth/utils/auth-ui.utils";

const SESSION_COOKIE_PREFIXES = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  OAUTH_2FA_COOKIE,
];

/**
 * Clears stale NextAuth and OAuth 2FA cookies when server DB session validation rejects a JWT,
 * breaking any Edge <-> SSR redirect loop cleanly before rendering /login.
 */
export async function GET(request: NextRequest) {
  const safeCallback = sanitizeCallbackUrl(
    request.nextUrl.searchParams.get("callbackUrl"),
    "/dashboard"
  );
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", safeCallback);
  loginUrl.searchParams.set("error", "SessionExpired");

  const res = NextResponse.redirect(loginUrl);
  for (const cookie of request.cookies.getAll()) {
    if (SESSION_COOKIE_PREFIXES.some((prefix) => cookie.name === prefix || cookie.name.startsWith(`${prefix}.`))) {
      res.cookies.delete(cookie.name);
      res.cookies.set(cookie.name, "", { path: "/", maxAge: 0 });
    }
  }
  return res;
}
