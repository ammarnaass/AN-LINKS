import { NextRequest, NextResponse } from "next/server";
import { enforceApiMutationCsrf, isPublicTokenOrVisitorApiRoute } from "@/shared/lib/edge-api-csrf";
import { isSecureCookieEnvironment } from "./auth-constants";
import { resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { getEdgeAuthErrorCopy, resolveEdgeLocale } from "./edge-locale.helper";
import {
  applyEdgeSecurityHeaders,
  createMaintenanceResponse,
  getEdgeMaintenanceState,
} from "./edge-middleware.helper";
import {
  createEdgeAuthLoader,
  MAINTENANCE_EXEMPT_EXACT,
  MAINTENANCE_EXEMPT_PREFIXES,
  PUBLIC_API_EXACT,
  PUBLIC_API_PREFIXES,
  shouldRewriteCustomDomain,
} from "./edge-route-matchers.helper";

/** Edge-safe request dispatcher handling CSRF, maintenance gate, RBAC/2FA redirects, custom domains, headers & affiliate cookie. */
export async function executeEdgeMiddleware(request: NextRequest): Promise<NextResponse> {
  const hostHeader = request.headers.get("host") || "";
  const hostname = hostHeader.split(":")[0]?.toLowerCase();
  const pathname = request.nextUrl.pathname;
  const edgeLocale = resolveEdgeLocale(request);
  const edgeCopy = getEdgeAuthErrorCopy(edgeLocale);

  const csrfBlocked = enforceApiMutationCsrf(request);
  if (csrfBlocked) return csrfBlocked;

  const secureCookie = isSecureCookieEnvironment();
  const { getTokenOnce, getEdgeAuthStateOnce } = createEdgeAuthLoader(request, secureCookie);

  const isMaintenanceExempt =
    MAINTENANCE_EXEMPT_EXACT.has(pathname) ||
    MAINTENANCE_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isMaintenanceExempt) {
    const maintenance = await getEdgeMaintenanceState();
    if (maintenance.active) {
      const token = await getTokenOnce();
      const edgeAuth = await getEdgeAuthStateOnce();
      if (!token || edgeAuth.effectiveRevoked || edgeAuth.pending2fa || edgeAuth.effectiveRole !== "ADMIN") {
        return createMaintenanceResponse(pathname, maintenance.message, edgeLocale);
      }
    }
  }

  const isDashboardRoute = pathname.startsWith("/dashboard");
  const isAdminRoute = pathname.startsWith("/admin");
  const isCheckoutRoute = pathname.startsWith("/checkout");
  const isAuthFormRoute = pathname === "/login" || pathname === "/register";
  const isProtectedApiRoute =
    pathname.startsWith("/api/") &&
    !PUBLIC_API_EXACT.has(pathname) &&
    !PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix)) &&
    !isPublicTokenOrVisitorApiRoute(pathname, request.method);

  if (isDashboardRoute || isAdminRoute || isCheckoutRoute || isAuthFormRoute || isProtectedApiRoute) {
    const token = await getTokenOnce();
    const { hasValidIdentity, effectiveRevoked, effectiveRole, pending2fa: isPendingOAuth2fa } =
      await getEdgeAuthStateOnce();

    if (isProtectedApiRoute && (!token || !hasValidIdentity)) {
      return NextResponse.json({ success: false, error: edgeCopy.unauthorized }, { status: 401 });
    }
    if (isProtectedApiRoute && token) {
      if (effectiveRevoked) return NextResponse.json({ success: false, error: edgeCopy.sessionRevoked }, { status: 401 });
      if (isPendingOAuth2fa) return NextResponse.json({ success: false, error: edgeCopy.requires2fa }, { status: 401 });
    }

    if (isDashboardRoute || isAdminRoute || isCheckoutRoute) {
      if (!token || !hasValidIdentity || effectiveRevoked) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
        return NextResponse.redirect(loginUrl);
      }
      if (isPendingOAuth2fa) {
        const twoFaUrl = new URL("/login", request.url);
        twoFaUrl.searchParams.set("verify2fa", "1");
        twoFaUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
        return NextResponse.redirect(twoFaUrl);
      }
      if (isAdminRoute && effectiveRole !== "ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    }

    if (isAuthFormRoute && token && hasValidIdentity && !effectiveRevoked) {
      if (isPendingOAuth2fa) {
        if (pathname !== "/login" || request.nextUrl.searchParams.get("verify2fa") !== "1") {
          const twoFaUrl = new URL("/login", request.url);
          twoFaUrl.searchParams.set("verify2fa", "1");
          const rawCallback = request.nextUrl.searchParams.get("callbackUrl");
          if (rawCallback) twoFaUrl.searchParams.set("callbackUrl", rawCallback);
          return NextResponse.redirect(twoFaUrl);
        }
      } else {
        const defaultDest = effectiveRole === "ADMIN" ? "/admin" : "/dashboard";
        let destPath = resolvePostAuthDestination(request.nextUrl.searchParams, defaultDest);
        if (effectiveRole !== "ADMIN" && destPath.startsWith("/admin")) destPath = "/dashboard";
        return NextResponse.redirect(new URL(destPath, request.url));
      }
    }
  }

  let response: NextResponse;
  if (hostname && shouldRewriteCustomDomain(hostname, pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `/domain/${hostname}${pathname === "/" ? "" : pathname}`;
    response = NextResponse.rewrite(url);
  } else {
    response = NextResponse.next();
  }

  applyEdgeSecurityHeaders(response, pathname);
  const refCode = request.nextUrl.searchParams.get("ref")?.trim();
  if (refCode && /^[a-zA-Z0-9_-]{2,40}$/.test(refCode)) {
    response.cookies.set("anlinks_ref", refCode, {
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
      sameSite: "lax",
      secure: secureCookie,
    });
  }
  return response;
}
