import { NextRequest, NextResponse } from "next/server";

function getExpectedOrigin(request: NextRequest): string {
  const trustProxyHeaders =
    process.env.VERCEL === "1" ||
    Boolean(process.env.VERCEL_URL) ||
    process.env.TRUST_PROXY_HEADERS === "true";

  const forwardedHost = trustProxyHeaders
    ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    : undefined;
  const host = (forwardedHost || request.headers.get("host"))?.split(",")[0]?.trim();
  const forwardedProto = trustProxyHeaders
    ? request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
    : undefined;
  const proto =
    forwardedProto ||
    request.nextUrl.protocol.replace(":", "") ||
    "https";
  if (host) {
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

/**
 * Validates Origin, Referer, and Sec-Fetch-Site headers on mutating endpoints to block cross-site CSRF.
 * Returns a 403 NextResponse if cross-site origin mismatch is detected, or null when allowed.
 */
export function enforceSameOrigin(request: NextRequest): NextResponse | null {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return NextResponse.json(
      { success: false, error: "طلب غير مصرح به من مصدر خارجي" },
      { status: 403 }
    );
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    try {
      const origin = new URL(originHeader).origin;
      const expected = getExpectedOrigin(request);
      if (origin !== expected && origin !== request.nextUrl.origin) {
        return NextResponse.json(
          { success: false, error: "طلب غير مصرح به (Origin mismatch)" },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "رأس المصدر غير صالح" },
        { status: 403 }
      );
    }
  } else {
    const refererHeader = request.headers.get("referer");
    if (refererHeader) {
      try {
        const refOrigin = new URL(refererHeader).origin;
        const expected = getExpectedOrigin(request);
        if (refOrigin !== expected && refOrigin !== request.nextUrl.origin) {
          return NextResponse.json(
            { success: false, error: "طلب غير مصرح به (Referer mismatch)" },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { success: false, error: "رأس المرجع غير صالح" },
          { status: 403 }
        );
      }
    }
  }

  return null;
}

/**
 * Blocks silent cross-site subresource Logout CSRF (e.g., <img src="/api/auth/clear-session">).
 */
export function isCrossSiteSubresourceLogout(request: NextRequest): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  const secFetchDest = request.headers.get("sec-fetch-dest")?.toLowerCase();
  if (secFetchSite === "cross-site" && secFetchDest && secFetchDest !== "document") {
    return true;
  }
  return false;
}
