import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies } from "@/features/auth/server/auth-constants";
import { resolvePostAuthDestination } from "@/features/auth/utils/auth-ui.utils";
import { isCrossSiteSubresourceLogout } from "@/shared/lib/request-security";

/**
 * Clears stale NextAuth and OAuth 2FA cookies when server DB session validation rejects a JWT,
 * breaking any Edge <-> SSR redirect loop cleanly before rendering /login.
 */
export async function GET(request: NextRequest) {
  const safeCallback = resolvePostAuthDestination(
    request.nextUrl.searchParams,
    "/dashboard"
  );
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", safeCallback);

  if (isCrossSiteSubresourceLogout(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-site logout blocked" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  loginUrl.searchParams.set("error", "SessionExpired");

  const res = NextResponse.redirect(loginUrl);
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  clearAuthCookies(res, request.cookies.getAll());
  return res;
}
