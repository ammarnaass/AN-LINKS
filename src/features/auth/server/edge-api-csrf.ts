import { NextRequest, NextResponse } from "next/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const CSRF_EXEMPT_PREFIXES = [
  "/api/payments/webhook/",
  "/api/subscriptions/webhooks/",
  "/api/webhooks/",
  "/api/cron/",
  "/api/auth/callback/",
];

const CSRF_EXEMPT_EXACT = new Set(["/api/newsletter/unsubscribe"]);

function isSignedUnsubscribeRoute(pathname: string, request: NextRequest): boolean {
  if (CSRF_EXEMPT_EXACT.has(pathname)) {
    return Boolean(request.nextUrl.searchParams.get("sig"));
  }
  if (/^\/api\/bio\/[^/]+\/unsubscribe\/?$/.test(pathname)) {
    return Boolean(request.nextUrl.searchParams.get("sig"));
  }
  return false;
}

/**
 * Enforces universal same-origin CSRF protection across mutating /api/* routes in Edge middleware.
 * Exempts only safe HTTP methods, signed PSP/social webhooks, cron routes, OAuth callbacks,
 * and HMAC-signed RFC 8058 one-click email unsubscribe requests.
 */
export function enforceApiMutationCsrf(request: NextRequest): NextResponse | null {
  const pathname = request.nextUrl.pathname;
  if (!pathname.startsWith("/api/")) return null;
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return null;

  if (CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  if (isSignedUnsubscribeRoute(pathname, request)) {
    return null;
  }

  return enforceSameOrigin(request);
}

const PUBLIC_TOKEN_OR_VISITOR_API_RULES: Array<{ method: string; pattern: RegExp }> = [
  { method: "GET", pattern: /^\/api\/products\/[^/]+\/guide\/?$/ },
  { method: "GET", pattern: /^\/api\/orders\/[^/]+\/receipt\/?$/ },
  { method: "GET", pattern: /^\/api\/appointments\/[^/]+\/calendar\/?$/ },
  { method: "POST", pattern: /^\/api\/notifications\/[^/]+\/click\/?$/ },
];

/**
 * Matches public token-gated or visitor telemetry API endpoints with explicit HTTP methods
 * so surrounding CRUD routes under the same prefixes remain session-protected.
 */
export function isPublicTokenOrVisitorApiRoute(pathname: string, method: string): boolean {
  const normalizedMethod = method.toUpperCase();
  return PUBLIC_TOKEN_OR_VISITOR_API_RULES.some(
    (rule) => rule.method === normalizedMethod && rule.pattern.test(pathname)
  );
}
