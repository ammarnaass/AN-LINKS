/**
 * Shared Edge + Node runtime resolver for Auth / OAuth-2FA HMAC secrets.
 */
export function resolveAuthSecret(): string {
  return (
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV !== "production" ? "dev_only_anlinks_secret" : "")
  );
}
