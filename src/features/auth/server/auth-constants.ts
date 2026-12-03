export const OAUTH_2FA_COOKIE = "anlinks_oauth_2fa";
export const AUTH_SHORT_SESSION_SECONDS = 12 * 60 * 60; // 12 hours when rememberMe is unchecked
export const AUTH_LONG_SESSION_SECONDS = 30 * 24 * 60 * 60; // 30 days default
export const SESSION_VERIFIED_IN_JWT = Symbol.for("anlinks.sessionVerifiedInJwt");
export const SESSION_TOKEN_SYMBOL = Symbol.for("anlinks.sessionToken");

export const SESSION_COOKIE_PREFIXES = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "__Host-next-auth.session-token",
] as const;

export const CLEARABLE_AUTH_COOKIE_PREFIXES = [
  ...SESSION_COOKIE_PREFIXES,
  OAUTH_2FA_COOKIE,
] as const;

/**
 * Resolves whether auth/session cookies should enforce the Secure attribute.
 */
export function isSecureCookieEnvironment(): boolean {
  const isProd =
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_INSECURE_LOCAL_HTTP !== "true";
  return Boolean(
    isProd ||
      process.env.NEXTAUTH_URL?.startsWith("https://") ||
      process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ||
      process.env.VERCEL_URL?.startsWith("https://") ||
      process.env.VERCEL === "1" ||
      process.env.FORCE_SECURE_COOKIES === "true"
  );
}

/**
 * Checks if a cookie store contains any non-empty NextAuth session token cookie.
 */
export function hasNextAuthSessionCookie(
  cookieStore: { getAll: () => Array<{ name: string; value?: string }> } | null | undefined
): boolean {
  if (!cookieStore) return false;
  return cookieStore
    .getAll()
    .some(
      (c) =>
        Boolean(c.value) &&
        SESSION_COOKIE_PREFIXES.some(
          (prefix) => c.name === prefix || c.name.startsWith(`${prefix}.`)
        )
    );
}

/**
 * Clears all stale NextAuth session and OAuth 2FA cookies while preserving RFC-required Secure flags
 * so HTTPS browsers do not silently reject deletion of __Secure- / __Host- cookies.
 */
export function clearAuthCookies(
  res: {
    cookies: {
      set: (
        name: string,
        value: string,
        options: {
          httpOnly?: boolean;
          sameSite?: "lax" | "strict" | "none";
          secure?: boolean;
          path?: string;
          maxAge?: number;
        }
      ) => unknown;
    };
  },
  requestCookies: Array<{ name: string }>
): void {
  const envSecure = isSecureCookieEnvironment();
  for (const cookie of requestCookies) {
    const matches = CLEARABLE_AUTH_COOKIE_PREFIXES.some(
      (prefix) => cookie.name === prefix || cookie.name.startsWith(`${prefix}.`)
    );
    if (!matches) continue;

    const needsSecure =
      envSecure ||
      cookie.name.startsWith("__Secure-") ||
      cookie.name.startsWith("__Host-");

    res.cookies.set(cookie.name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: needsSecure,
      path: "/",
      maxAge: 0,
    });
  }
}
