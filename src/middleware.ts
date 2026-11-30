import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";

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

export async function middleware(request: NextRequest) {
  const hostHeader = request.headers.get("host") || "";
  const hostname = hostHeader.split(":")[0]?.toLowerCase();
  const pathname = request.nextUrl.pathname;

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

    if (isProtectedApiRoute && (!token || !hasValidIdentity)) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    if (isProtectedApiRoute && token) {
      if (token.revoked) {
        return NextResponse.json({ success: false, error: "تم إنهاء الجلسة" }, { status: 401 });
      }
      if (token.requires2fa) {
        const ok2fa = await verifyEdge2faProof(
          request.cookies.get("anlinks_oauth_2fa")?.value,
          resolvedUserId,
          String(token.sessionToken || "")
        );
        if (!ok2fa) {
          return NextResponse.json({ success: false, error: "يتطلب إكمال التحقق الثنائي" }, { status: 401 });
        }
      }
    }

    if (isDashboardRoute || isAdminRoute || isCheckoutRoute) {
      if (!token || !hasValidIdentity || token.revoked) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
        return NextResponse.redirect(loginUrl);
      }
      if (token.requires2fa) {
        const ok2fa = await verifyEdge2faProof(
          request.cookies.get("anlinks_oauth_2fa")?.value,
          resolvedUserId,
          String(token.sessionToken || "")
        );
        if (!ok2fa) {
          const twoFaUrl = new URL("/login?verify2fa=1", request.url);
          return NextResponse.redirect(twoFaUrl);
        }
      }
      const isTokenAdmin = token.role === "ADMIN";
      if (isAdminRoute && !isTokenAdmin) {
        const dashboardUrl = new URL("/dashboard", request.url);
        return NextResponse.redirect(dashboardUrl);
      }
    }

    if (isAuthFormRoute && token && hasValidIdentity && !token.revoked) {
      const pending2fa =
        Boolean(token.requires2fa) &&
        !(await verifyEdge2faProof(
          request.cookies.get("anlinks_oauth_2fa")?.value,
          resolvedUserId,
          String(token.sessionToken || "")
        ));
      if (!pending2fa) {
        const planParam = request.nextUrl.searchParams.get("plan");
        if (planParam && planParam !== "free") {
          const checkoutUrl = new URL("/checkout", request.url);
          checkoutUrl.searchParams.set("plan", planParam);
          return NextResponse.redirect(checkoutUrl);
        }
        const dashboardUrl = new URL("/dashboard", request.url);
        return NextResponse.redirect(dashboardUrl);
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
      secure: process.env.NODE_ENV === "production",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
