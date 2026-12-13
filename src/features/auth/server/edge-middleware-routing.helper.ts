import { NextRequest, NextResponse } from "next/server";
import { getToken, type JWT } from "next-auth/jwt";
import { enforceApiMutationCsrf, isPublicTokenOrVisitorApiRoute } from "@/shared/lib/edge-api-csrf";
import { OAUTH_2FA_COOKIE, isSecureCookieEnvironment } from "./auth-constants";
import { resolveAuthSecret } from "./auth-secret";
import { resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { getEdgeAuthErrorCopy, resolveEdgeLocale } from "./edge-locale.helper";
import {
  applyEdgeSecurityHeaders,
  createMaintenanceResponse,
  getEdgeMaintenanceState,
  getEdgeSessionAuthOverlay,
  isInternalOrLocalHost,
  verifyEdge2faProof,
  type EdgeAuthState,
} from "./edge-middleware.helper";

const MAINTENANCE_EXEMPT_EXACT = new Set([
  "/api/auth/session", "/api/auth/oauth-status", "/api/auth/forgot-password",
  "/api/auth/reset-password", "/api/auth/verify-email", "/api/auth/resend-verification",
  "/login", "/forgot-password", "/reset-password", "/verify-email", "/favicon.ico",
]);

const MAINTENANCE_EXEMPT_PREFIXES = [
  "/_next", "/admin", "/api/admin", "/api/health",
  "/api/auth/signin", "/api/auth/signout", "/api/auth/clear-session",
  "/api/auth/callback", "/api/auth/csrf", "/api/auth/providers",
  "/api/auth/error", "/api/auth/verify-oauth-2fa",
  "/api/payments/webhook/", "/api/subscriptions/webhooks/", "/api/webhooks/", "/api/cron/",
];

const PUBLIC_API_EXACT = new Set(["/api/newsletter/subscribe", "/api/newsletter/unsubscribe"]);

const PUBLIC_API_PREFIXES = [
  "/api/auth/", "/api/bio/", "/api/payments/", "/api/subscriptions/webhooks/",
  "/api/subscriptions/plans", "/api/subscriptions/validate-coupon", "/api/platforms",
  "/api/currencies", "/api/views/", "/api/library/", "/api/learn/",
  "/api/notifications/active", "/api/og/", "/api/products/download/",
  "/api/webhooks/", "/api/i18n/", "/api/reports", "/api/health", "/api/cron/", "/api/go/",
];

function createEdgeAuthLoader(request: NextRequest, secureCookie: boolean) {
  let tokenLoaded = false;
  let cachedToken: JWT | null = null;
  let authStateLoaded = false;
  let cachedAuthState: EdgeAuthState | null = null;

  const getTokenOnce = async (): Promise<JWT | null> => {
    if (!tokenLoaded) {
      cachedToken = (await getToken({
        req: request,
        secret: resolveAuthSecret() || undefined,
        secureCookie,
        raw: false,
      }).catch(() => null)) as JWT | null;
      tokenLoaded = true;
    }
    return cachedToken;
  };

  const getEdgeAuthStateOnce = async (): Promise<EdgeAuthState> => {
    if (authStateLoaded && cachedAuthState) return cachedAuthState;
    const token = await getTokenOnce();
    const hasValidIdentity = Boolean(token?.id || token?.sub);
    const resolvedUserId = String(token?.id || token?.sub || "");
    const resolvedSessionToken = String(token?.sessionToken || "");
    const rememberExpired =
      typeof token?.rememberExpiresAt === "number" &&
      Math.floor(Date.now() / 1000) > token.rememberExpiresAt;
    const edgeOverlay =
      token && hasValidIdentity && !token.revoked && !rememberExpired
        ? await getEdgeSessionAuthOverlay(
            resolvedUserId,
            resolvedSessionToken,
            typeof token.iat === "number" ? token.iat : undefined,
            typeof token.loginAtMs === "number" ? token.loginAtMs : undefined
          )
        : { invalidated: false };
    const effectiveRevoked = Boolean(token?.revoked || rememberExpired || edgeOverlay.invalidated);
    const pending2fa =
      Boolean(token?.requires2fa) &&
      !(await verifyEdge2faProof(
        request.cookies.get(OAUTH_2FA_COOKIE)?.value,
        resolvedUserId,
        resolvedSessionToken
      ));

    cachedAuthState = {
      hasValidIdentity,
      resolvedUserId,
      resolvedSessionToken,
      rememberExpired,
      edgeOverlay,
      pending2fa,
      effectiveRevoked,
      effectiveRole: edgeOverlay.overrideRole || token?.role,
    };
    authStateLoaded = true;
    return cachedAuthState;
  };

  return { getTokenOnce, getEdgeAuthStateOnce };
}

function shouldRewriteCustomDomain(hostname: string | undefined, pathname: string): boolean {
  const isCustomDomain =
    hostname &&
    !isInternalOrLocalHost(hostname) &&
    !hostname.endsWith(".anlinks.dev") &&
    !hostname.endsWith(".vercel.app");

  return Boolean(
    isCustomDomain &&
      !pathname.startsWith("/_next") &&
      !pathname.startsWith("/api") &&
      !pathname.startsWith("/go/") &&
      !pathname.startsWith("/ref/") &&
      !pathname.startsWith("/bookings/") &&
      !pathname.startsWith("/certificates/") &&
      !pathname.startsWith("/learn/") &&
      pathname !== "/library" &&
      !pathname.startsWith("/library/") &&
      pathname !== "/checkout" &&
      !pathname.startsWith("/checkout/") &&
      pathname !== "/favicon.ico"
  );
}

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
