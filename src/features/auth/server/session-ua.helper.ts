/** Parse user-agent browser, OS, and device form factor for session inventory. */
export function parseSessionUserAgent(ua?: string | null): {
  browser: string;
  os: string;
  deviceType: "desktop" | "mobile" | "tablet";
} {
  if (!ua) return { browser: "متصفح غير معروف", os: "نظام غير معروف", deviceType: "desktop" };
  const lower = ua.toLowerCase();

  let os = "Linux";
  if (lower.includes("win")) os = "Windows";
  else if (lower.includes("mac") && !lower.includes("iphone") && !lower.includes("ipad")) os = "macOS";
  else if (lower.includes("iphone")) os = "iOS (iPhone)";
  else if (lower.includes("ipad")) os = "iPadOS";
  else if (lower.includes("android")) os = "Android";

  let browser = "Chrome";
  if (lower.includes("edg/")) browser = "Microsoft Edge";
  else if (lower.includes("firefox")) browser = "Firefox";
  else if (lower.includes("safari") && !lower.includes("chrome")) browser = "Safari";
  else if (lower.includes("opr") || lower.includes("opera")) browser = "Opera";

  let deviceType: "desktop" | "mobile" | "tablet" = "desktop";
  if (lower.includes("iphone") || (lower.includes("android") && lower.includes("mobile"))) {
    deviceType = "mobile";
  } else if (lower.includes("ipad") || lower.includes("tablet")) {
    deviceType = "tablet";
  }

  return { browser, os, deviceType };
}

/** Mask opaque session token leaving only last 8 characters for display. */
export function redactSessionToken(token: string): string {
  if (!token || token.length <= 8) return "****";
  return `****${token.slice(-8)}`;
}
