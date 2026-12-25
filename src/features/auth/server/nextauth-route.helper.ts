import NextAuth from "next-auth";
import { getToken, type JWT } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { buildDynamicAuthOptions } from "./auth.options";
import { resolveAuthSecret } from "./auth-secret";
import { isSecureCookieEnvironment } from "./auth-constants";
import { applyNextAuthCookiePolicies } from "./nextauth-cookie.helper";

export type NextAuthRouteContext = { params: Promise<{ nextauth: string[] }> };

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

async function shouldStripSessionPersistence(req: NextRequest): Promise<boolean> {
  const token = (await getToken({
    req,
    secret: resolveAuthSecret() || undefined,
    secureCookie: isSecureCookieEnvironment(),
    raw: false,
  }).catch(() => null)) as JWT | null;
  return token?.rememberMe === false;
}

async function resolveNextAuthIntent(req: NextRequest, context: NextAuthRouteContext) {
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
    shouldStripPersistence = await shouldStripSessionPersistence(req);
  }
  return { shouldStripPersistence, isSignOut };
}

/** Runs NextAuth with dynamic options and applies session persistence cookie policies. */
export async function handleNextAuthRequest(req: NextRequest, context: NextAuthRouteContext) {
  const intent = await resolveNextAuthIntent(req, context);
  const dynamicOptions = await buildDynamicAuthOptions();
  const nextAuthHandler = NextAuth(dynamicOptions);
  const res: Response = await nextAuthHandler(req, context);

  if (!intent.shouldStripPersistence && !intent.isSignOut) {
    return res;
  }
  return applyNextAuthCookiePolicies(res, intent);
}
