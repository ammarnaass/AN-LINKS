import { NextRequest } from "next/server";
import { getToken, type JWT } from "next-auth/jwt";
import { OAUTH_2FA_COOKIE } from "./auth-constants";
import { resolveAuthSecret } from "./auth-secret";
import {
  getEdgeSessionAuthOverlay,
  isInternalOrLocalHost,
  verifyEdge2faProof,
  type EdgeAuthState,
} from "./edge-middleware.helper";

export const MAINTENANCE_EXEMPT_EXACT = new Set([
  "/api/auth/session", "/api/auth/oauth-status", "/api/auth/forgot-password",
  "/api/auth/reset-password", "/api/auth/verify-email", "/api/auth/resend-verification",
  "/login", "/forgot-password", "/reset-password", "/verify-email", "/favicon.ico",
]);

export const MAINTENANCE_EXEMPT_PREFIXES = [
  "/_next", "/admin", "/api/admin", "/api/health",
  "/api/auth/signin", "/api/auth/signout", "/api/auth/clear-session",
  "/api/auth/callback", "/api/auth/csrf", "/api/auth/providers",
  "/api/auth/error", "/api/auth/verify-oauth-2fa",
  "/api/payments/webhook/", "/api/subscriptions/webhooks/", "/api/webhooks/", "/api/cron/",
];

export const PUBLIC_API_EXACT = new Set(["/api/newsletter/subscribe", "/api/newsletter/unsubscribe"]);

export const PUBLIC_API_PREFIXES = [
  "/api/auth/", "/api/bio/", "/api/payments/", "/api/subscriptions/webhooks/",
  "/api/subscriptions/plans", "/api/subscriptions/validate-coupon", "/api/platforms",
  "/api/currencies", "/api/views/", "/api/library/", "/api/learn/",
  "/api/notifications/active", "/api/og/", "/api/products/download/",
  "/api/webhooks/", "/api/i18n/", "/api/reports", "/api/health", "/api/cron/", "/api/go/",
];

/** Memoize JWT token decoding and Redis revocation/overlay evaluation per request in Edge middleware. */
export function createEdgeAuthLoader(request: NextRequest, secureCookie: boolean) {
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

/** Determine whether an incoming request host is a creator custom domain eligible for rewrite. */
export function shouldRewriteCustomDomain(hostname: string | undefined, pathname: string): boolean {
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
