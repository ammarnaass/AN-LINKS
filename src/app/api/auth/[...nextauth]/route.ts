import NextAuth from "next-auth";
import { getToken, type JWT } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { buildDynamicAuthOptions } from "@/features/auth/server/auth.options";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";
import {
  OAUTH_2FA_COOKIE,
  SESSION_COOKIE_PREFIXES,
  isSecureCookieEnvironment,
} from "@/features/auth/server/auth-constants";

function isSessionTokenCookie(setCookieHeader: string): boolean {
  const eqIdx = setCookieHeader.indexOf("=");
  if (eqIdx <= 0) return false;
  const name = setCookieHeader.slice(0, eqIdx).trim();
  return SESSION_COOKIE_PREFIXES.some(
    (prefix) => name === prefix || name.startsWith(`${prefix}.`)
  );
}

function stripPersistenceFromSessionCookie(setCookieHeader: string): string {
  if (!isSessionTokenCookie(setCookieHeader)) return setCookieHeader;
  const [nameValue, ...attrs] = setCookieHeader.split(";");
  if (!nameValue) return setCookieHeader;
  const eqIdx = nameValue.indexOf("=");
  const value = eqIdx >= 0 ? nameValue.slice(eqIdx + 1).trim() : "";
  if (!value) return setCookieHeader;
  if (attrs.some((attr) => attr.trim().toLowerCase() === "max-age=0")) {
    return setCookieHeader;
  }
  const sessionAttrs = attrs.filter((attr) => {
    const lower = attr.trim().toLowerCase();
    return !lower.startsWith("max-age=") && !lower.startsWith("expires=");
  });
  return [nameValue, ...sessionAttrs].join(";");
}

async function isRememberMeFalse(req: NextRequest): Promise<boolean> {
  try {
    const raw = await req.clone().text();
    if (!raw) return false;
    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    if (contentType.includes("application/json")) {
      const parsed = JSON.parse(raw) as { rememberMe?: unknown };
      return parsed?.rememberMe === false || parsed?.rememberMe === "false";
    }
    return new URLSearchParams(raw).get("rememberMe") === "false";
  } catch {
    return false;
  }
}

function copyHeadersWithCookies(source: Headers, cookies: string[]): Headers {
  const headers = new Headers();
  source.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") {
      headers.append(key, value);
    }
  });
  for (const cookie of cookies) {
    headers.append("set-cookie", cookie);
  }
  return headers;
}

async function handler(
  req: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> }
) {
  const resolvedParams = await Promise.resolve(context?.params).catch(() => undefined);
  const segments = Array.isArray(resolvedParams?.nextauth) ? resolvedParams.nextauth : [];
  const segmentPath = segments.join("/");
  const pathname = req.nextUrl?.pathname || "";
  const isPost = req.method === "POST";
  const isGetOrPost = req.method === "GET" || isPost;
  const isCredCallback =
    isPost &&
    (segmentPath === "callback/credentials" ||
      pathname.endsWith("/api/auth/callback/credentials"));
  const isSessionEndpoint =
    isGetOrPost &&
    (segmentPath === "session" || pathname.endsWith("/api/auth/session"));
  const isSignOut =
    isPost && (segmentPath === "signout" || pathname.endsWith("/api/auth/signout"));

  let shouldStripPersistence = false;
  if (isCredCallback) {
    shouldStripPersistence = await isRememberMeFalse(req);
  } else if (isSessionEndpoint) {
    const token = (await getToken({
      req,
      secret: resolveAuthSecret() || undefined,
      secureCookie: isSecureCookieEnvironment(),
      raw: false,
    }).catch(() => null)) as JWT | null;
    shouldStripPersistence = token?.rememberMe === false;
  }

  const dynamicOptions = await buildDynamicAuthOptions();
  const nextAuthHandler = NextAuth(dynamicOptions);
  const res: Response = await nextAuthHandler(req, context);

  if (!shouldStripPersistence && !isSignOut) {
    return res;
  }

  const existingCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")!]
        : [];

  const updatedCookies = shouldStripPersistence
    ? existingCookies.map(stripPersistenceFromSessionCookie)
    : [...existingCookies];

  if (isSignOut) {
    const secureFlag = isSecureCookieEnvironment() ? "; Secure" : "";
    updatedCookies.push(
      `${OAUTH_2FA_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag}`
    );
  }

  return new NextResponse(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: copyHeadersWithCookies(res.headers, updatedCookies),
  });
}

export { handler as GET, handler as POST };
