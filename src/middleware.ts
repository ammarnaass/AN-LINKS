import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";
import {
  OAUTH_2FA_COOKIE,
  isSecureCookieEnvironment,
} from "@/features/auth/server/auth-constants";
import { sanitizeCallbackUrl } from "@/features/auth/utils/auth-ui.utils";

const ROOT_DOMAINS = [
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "anlinks.dev",
  "www.anlinks.dev",
  "app.anlinks.dev",
];

function getConfiguredRootHosts(): string[] {
  const configured = new Set<string>(ROOT_DOMAINS);
  const extra = process.env.APP_ROOT_DOMAINS || "";
  for (const raw of extra.split(",")) {
    const clean = raw.trim().toLowerCase().split(":")[0];
    if (clean) configured.add(clean);
  }
  for (const envUrl of [process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!envUrl) continue;
    try {
      const parsedHost = new URL(envUrl).hostname.toLowerCase();
      if (parsedHost) configured.add(parsedHost);
    } catch {
      // Ignore invalid env URL
    }
  }
  return Array.from(configured);
}

function isInternalOrLocalHost(hostname: string): boolean {
  const cleanHost = hostname.toLowerCase().split(":")[0];
  if (getConfiguredRootHosts().includes(cleanHost)) return true;
  if (/^(127\.|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(hostname)) return true;
  if (hostname === "::1" || hostname === "[::1]") return true;
  if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return true;
  return false;
}

async function verifyEdge2faProof(
  cookieVal: string | undefined,
  userId: string,
  sessionToken: string
): Promise<boolean> {
  if (!cookieVal || !userId || !sessionToken) return false;
  const secret = resolveAuthSecret();
  if (!secret || !globalThis.crypto?.subtle) return false;
  try {
    const key = await globalThis.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await globalThis.crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`oauth2fa:${userId}:${sessionToken}`)
    );
    const hex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const expected = `${userId}:${hex}`;
    if (cookieVal.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) {
      diff |= cookieVal.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

async function getEdgeMaintenanceState(): Promise<{ active: boolean; message?: string }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) return { active: false };

  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, "")}/get/platform:maintenance`, {
      signal: AbortSignal.timeout(400),
      headers: { Authorization: `Bearer ${redisToken}` },
    });
    if (!res.ok) return { active: false };
    const json = (await res.json()) as { result?: string | null };
    if (!json?.result) return { active: false };
    const parsed = JSON.parse(json.result) as { maintenanceMode?: boolean; maintenanceMessage?: string };
    return { active: Boolean(parsed?.maintenanceMode), message: parsed?.maintenanceMessage };
  } catch {
    return { active: false };
  }
}

async function getEdgeSessionAuthOverlay(
  userId: string,
  sessionToken: string,
  tokenIatSec?: number,
  tokenLoginAtMs?: number
): Promise<{ invalidated: boolean; overrideRole?: string }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken || !userId) return { invalidated: false };

  const base = redisUrl.replace(/\/$/, "");
  const headers = { Authorization: `Bearer ${redisToken}` };
  try {
    const checks: Promise<Response>[] = [
      fetch(`${base}/hgetall/${encodeURIComponent(`user:auth:${userId}`)}`, {
        signal: AbortSignal.timeout(350),
        headers,
      }),
    ];
    if (sessionToken) {
      checks.push(
        fetch(`${base}/get/session:revoked:${encodeURIComponent(sessionToken)}`, {
          signal: AbortSignal.timeout(350),
          headers,
        })
      );
    }
    const [userRes, sessRes] = await Promise.all(checks);
    if (sessRes?.ok) {
      const sJson = (await sessRes.json()) as { result?: string | null };
      if (sJson?.result === "1") return { invalidated: true };
    }
    if (userRes?.ok) {
      const uJson = (await userRes.json()) as { result?: string[] | null };
      if (Array.isArray(uJson?.result) && uJson.result.length > 0) {
        const hash: Record<string, string> = {};
        for (let i = 0; i < uJson.result.length - 1; i += 2) {
          hash[uJson.result[i]] = uJson.result[i + 1];
        }
        if (hash.isDeleted === "1" || hash.isSuspended === "1") {
          return { invalidated: true };
        }
        const minIatMs = hash.minIatMs ? Number(hash.minIatMs) : undefined;
        const issuedAtMs =
          typeof tokenLoginAtMs === "number"
            ? tokenLoginAtMs
            : typeof tokenIatSec === "number"
              ? tokenIatSec * 1000 + 999
              : undefined;
        if (
          typeof minIatMs === "number" &&
          Number.isFinite(minIatMs) &&
          typeof issuedAtMs === "number" &&
          issuedAtMs < minIatMs
        ) {
          return { invalidated: true };
        }
        return { invalidated: false, overrideRole: hash.role };
      }
    }
  } catch {
    // Non-blocking fallback to Node DB checks
  }
  return { invalidated: false };
}

export async function middleware(request: NextRequest) {
  const hostHeader = request.headers.get("host") || "";
  const hostname = hostHeader.split(":")[0]?.toLowerCase();
  const pathname = request.nextUrl.pathname;

  // Enforce platform-wide maintenance mode (exempt admins, core NextAuth handshake, health, and static assets)
  const isMaintenanceAuthBypass =
    pathname === "/api/auth/session" ||
    pathname.startsWith("/api/auth/signin") ||
    pathname.startsWith("/api/auth/signout") ||
    pathname.startsWith("/api/auth/callback") ||
    pathname.startsWith("/api/auth/csrf") ||
    pathname.startsWith("/api/auth/providers") ||
    pathname.startsWith("/api/auth/error") ||
    pathname === "/api/auth/oauth-status" ||
    pathname.startsWith("/api/auth/verify-oauth-2fa");

  const isMaintenanceExempt =
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin") ||
    isMaintenanceAuthBypass ||
    pathname.startsWith("/api/health") ||
    pathname === "/login" ||
    pathname === "/favicon.ico";

  if (!isMaintenanceExempt) {
    const maintenance = await getEdgeMaintenanceState();
    if (maintenance.active) {
      const token = await getToken({
        req: request,
        secret: resolveAuthSecret() || undefined,
      }).catch(() => null);

      const maintUserId = String(token?.id || token?.sub || "");
      const maintSessionToken = String(token?.sessionToken || "");
      const maintRememberExpired =
        typeof token?.rememberExpiresAt === "number" &&
        Math.floor(Date.now() / 1000) > token.rememberExpiresAt;
      const maintOverlay =
        token && maintUserId && !token.revoked && !maintRememberExpired
          ? await getEdgeSessionAuthOverlay(
              maintUserId,
              maintSessionToken,
              typeof token.iat === "number" ? token.iat : undefined,
              typeof token.loginAtMs === "number" ? token.loginAtMs : undefined
            )
          : { invalidated: false };
      const maintPending2fa =
        Boolean(token?.requires2fa) &&
        !(await verifyEdge2faProof(
          request.cookies.get(OAUTH_2FA_COOKIE)?.value,
          maintUserId,
          maintSessionToken
        ));
      const effectiveMaintRole = maintOverlay.overrideRole || token?.role;

      if (
        !token ||
        token.revoked ||
        maintRememberExpired ||
        maintPending2fa ||
        maintOverlay.invalidated ||
        effectiveMaintRole !== "ADMIN"
      ) {
        const msg = maintenance.message || "المنصة تخضع لصيانة دورية مجدولة وسنعود للعمل خلال دقائق.";
        if (pathname.startsWith("/api/")) {
          return NextResponse.json({ success: false, error: msg, maintenanceMode: true }, { status: 503 });
        }
        return new NextResponse(
          `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>وضع الصيانة | AN LINKS</title></head><body style="font-family:sans-serif;background:#090b10;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><main style="max-width:460px;background:#111521;padding:32px;border-radius:20px;border:1px solid #262c3d"><h1 style="margin:0 0 12px;font-size:22px">المنصة تحت الصيانة المجدولة</h1><p style="margin:0;color:#94a3b8;line-height:1.7">${msg.replace(/[<>&"']/g, "")}</p></main></body></html>`,
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "300" } }
        );
      }
    }
  }

  // 1. Session & Auth Guards for protected routes
  const isDashboardRoute = pathname.startsWith("/dashboard");
  const isAdminRoute = pathname.startsWith("/admin");
  const isCheckoutRoute = pathname.startsWith("/checkout");
  const isAuthFormRoute = pathname === "/login" || pathname === "/register";
  const isProtectedApiRoute =
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/auth/") &&
    !pathname.startsWith("/api/bio/") &&
    !pathname.startsWith("/api/payments/") &&
    !pathname.startsWith("/api/subscriptions/webhooks/") &&
    !pathname.startsWith("/api/subscriptions/plans") &&
    !pathname.startsWith("/api/subscriptions/validate-coupon") &&
    pathname !== "/api/newsletter/subscribe" &&
    pathname !== "/api/newsletter/unsubscribe" &&
    !pathname.startsWith("/api/platforms") &&
    !pathname.startsWith("/api/currencies") &&
    !pathname.startsWith("/api/views/") &&
    !pathname.startsWith("/api/library/") &&
    !pathname.startsWith("/api/learn/") &&
    !pathname.startsWith("/api/notifications/active") &&
    !pathname.startsWith("/api/og/") &&
    !pathname.startsWith("/api/products/download/") &&
    !pathname.startsWith("/api/webhooks/") &&
    !pathname.startsWith("/api/i18n/") &&
    !pathname.startsWith("/api/reports") &&
    !pathname.startsWith("/api/health") &&
    !pathname.startsWith("/api/cron/") &&
    !pathname.startsWith("/api/go/");

  if (isDashboardRoute || isAdminRoute || isCheckoutRoute || isAuthFormRoute || isProtectedApiRoute) {
    const token = await getToken({
      req: request,
      secret: resolveAuthSecret() || undefined,
    });

    const hasValidIdentity = Boolean(token?.id || token?.sub);
    const resolvedUserId = String(token?.id || token?.sub || "");
    const resolvedSessionToken = String(token?.sessionToken || "");
    const nowUnixSeconds = Math.floor(Date.now() / 1000);
    const rememberExpired =
      typeof token?.rememberExpiresAt === "number" && nowUnixSeconds > token.rememberExpiresAt;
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
    const effectiveRole = edgeOverlay.overrideRole || token?.role;

    if (isProtectedApiRoute && (!token || !hasValidIdentity)) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    if (isProtectedApiRoute && token) {
      if (effectiveRevoked) {
        return NextResponse.json({ success: false, error: "تم إنهاء الجلسة" }, { status: 401 });
      }
      if (token.requires2fa) {
        const ok2fa = await verifyEdge2faProof(
          request.cookies.get(OAUTH_2FA_COOKIE)?.value,
          resolvedUserId,
          resolvedSessionToken
        );
        if (!ok2fa) {
          return NextResponse.json({ success: false, error: "يتطلب إكمال التحقق الثنائي" }, { status: 401 });
        }
      }
    }

    if (isDashboardRoute || isAdminRoute || isCheckoutRoute) {
      if (!token || !hasValidIdentity || effectiveRevoked) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
        return NextResponse.redirect(loginUrl);
      }
      if (token.requires2fa) {
        const ok2fa = await verifyEdge2faProof(
          request.cookies.get(OAUTH_2FA_COOKIE)?.value,
          resolvedUserId,
          resolvedSessionToken
        );
        if (!ok2fa) {
          const twoFaUrl = new URL("/login", request.url);
          twoFaUrl.searchParams.set("verify2fa", "1");
          twoFaUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
          return NextResponse.redirect(twoFaUrl);
        }
      }
      const isTokenAdmin = effectiveRole === "ADMIN";
      if (isAdminRoute && !isTokenAdmin) {
        const dashboardUrl = new URL("/dashboard", request.url);
        return NextResponse.redirect(dashboardUrl);
      }
    }

    if (isAuthFormRoute && token && hasValidIdentity && !effectiveRevoked) {
      const pending2fa =
        Boolean(token.requires2fa) &&
        !(await verifyEdge2faProof(
          request.cookies.get(OAUTH_2FA_COOKIE)?.value,
          resolvedUserId,
          resolvedSessionToken
        ));
      if (pending2fa) {
        if (pathname !== "/login" || request.nextUrl.searchParams.get("verify2fa") !== "1") {
          const twoFaUrl = new URL("/login", request.url);
          twoFaUrl.searchParams.set("verify2fa", "1");
          const rawCallback = request.nextUrl.searchParams.get("callbackUrl");
          if (rawCallback) twoFaUrl.searchParams.set("callbackUrl", rawCallback);
          return NextResponse.redirect(twoFaUrl);
        }
      } else {
        const planParam = request.nextUrl.searchParams.get("plan");
        if (planParam && planParam !== "free") {
          const checkoutUrl = new URL("/checkout", request.url);
          checkoutUrl.searchParams.set("plan", planParam);
          return NextResponse.redirect(checkoutUrl);
        }
        const rawCallback = request.nextUrl.searchParams.get("callbackUrl");
        const defaultDest = effectiveRole === "ADMIN" ? "/admin" : "/dashboard";
        const destPath = sanitizeCallbackUrl(rawCallback, defaultDest);
        const destUrl = new URL(destPath, request.url);
        return NextResponse.redirect(destUrl);
      }
    }
  }

  // 2. Custom Domain Routing
  const isCustomDomain =
    hostname &&
    !isInternalOrLocalHost(hostname) &&
    !hostname.endsWith(".anlinks.dev") &&
    !hostname.endsWith(".vercel.app");

  let response: NextResponse;

  if (isCustomDomain) {
    if (
      pathname.startsWith("/_next") ||
      pathname.startsWith("/api") ||
      pathname.startsWith("/go/") ||
      pathname.startsWith("/ref/") ||
      pathname === "/favicon.ico"
    ) {
      response = NextResponse.next();
    } else {
      const url = request.nextUrl.clone();
      url.pathname = `/domain/${hostname}${pathname === "/" ? "" : pathname}`;
      response = NextResponse.rewrite(url);
    }
  } else {
    response = NextResponse.next();
  }

  // 3. SaaS Security Headers
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");

  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }

  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://connect.facebook.net https://analytics.tiktok.com https://www.googletagmanager.com https://sc-static.net",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com",
      "connect-src 'self' https:",
      "frame-ancestors 'self'",
    ].join("; ")
  );

  if (pathname.startsWith("/go/")) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }

  const refCode = request.nextUrl.searchParams.get("ref")?.trim();
  if (refCode && /^[a-zA-Z0-9_-]{2,40}$/.test(refCode)) {
    response.cookies.set("anlinks_ref", refCode, {
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
      sameSite: "lax",
      secure: isSecureCookieEnvironment(),
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
