export const OAUTH_2FA_COOKIE = "anlinks_oauth_2fa";
export const AUTH_SHORT_SESSION_SECONDS = 12 * 60 * 60; // 12 hours when rememberMe is unchecked
export const AUTH_LONG_SESSION_SECONDS = 30 * 24 * 60 * 60; // 30 days default

/**
 * Resolves whether auth/session cookies should enforce the Secure attribute.
 */
export function isSecureCookieEnvironment(): boolean {
  return Boolean(
    process.env.NEXTAUTH_URL?.startsWith("https://") ||
      process.env.VERCEL === "1" ||
      process.env.FORCE_SECURE_COOKIES === "true"
  );
}
