import { NextResponse } from "next/server";
import { getEdgeAuthErrorCopy, type EdgeLocale } from "./edge-locale.helper";
import { buildContentSecurityPolicy } from "./edge-csp.helper";

/** Builds the 503 maintenance response for API or HTML routes. */
export function createMaintenanceResponse(
  pathname: string,
  message?: string,
  locale: EdgeLocale = "ar"
): NextResponse {
  const t = getEdgeAuthErrorCopy(locale);
  const msg = message || t.maintenanceDefault;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ success: false, error: msg, maintenanceMode: true }, { status: 503 });
  }
  return new NextResponse(
    `<!DOCTYPE html><html lang="${locale}" dir="${t.dir}"><head><meta charset="utf-8"><title>${t.maintenanceHtmlTitle}</title></head><body style="font-family:sans-serif;background:#090b10;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><main style="max-width:460px;background:#111521;padding:32px;border-radius:20px;border:1px solid #262c3d"><h1 style="margin:0 0 12px;font-size:22px">${t.maintenanceTitle}</h1><p style="margin:0;color:#94a3b8;line-height:1.7">${msg.replace(/[<>&"']/g, "")}</p></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "300" } }
  );
}

/** Applies SaaS security headers, HSTS, Content-Security-Policy, and /go/ cache-control. */
export function applyEdgeSecurityHeaders(response: NextResponse, pathname: string): void {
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

  response.headers.set("Content-Security-Policy", buildContentSecurityPolicy());

  if (pathname.startsWith("/go/")) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }
}
