/**
 * Builds the Content-Security-Policy header for Next.js Edge middleware.
 * Omits `'unsafe-eval'` outside development while preserving payment/analytics/embed origins.
 */
export function buildContentSecurityPolicy(env: NodeJS.ProcessEnv = process.env): string {
  const isDev = env.NODE_ENV === "development";
  const scriptSources = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    "https://connect.facebook.net",
    "https://analytics.tiktok.com",
    "https://www.googletagmanager.com",
    "https://sc-static.net",
  ];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com",
    "connect-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}
