export interface SanitizeUrlResult {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}

const ALLOWED_PASSTHROUGH_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "fbclid",
  "gclid",
  "ttclid",
]);

/** Forwards safe marketing attribution & UTM query parameters onto the destination link URL. */
export function appendTrackingParams(targetUrl: string, incomingParams: URLSearchParams): URL {
  const destination = new URL(targetUrl);
  incomingParams.forEach((value, key) => {
    const cleanKey = key.toLowerCase().trim();
    if (
      (ALLOWED_PASSTHROUGH_PARAMS.has(cleanKey) || cleanKey.startsWith("utm_")) &&
      !destination.searchParams.has(key) &&
      value.trim().length > 0
    ) {
      destination.searchParams.set(key, value.trim());
    }
  });
  return destination;
}

export function sanitizeSafeNavigationUrl(
  rawUrl: string,
  options?: { allowRelative?: boolean }
): SanitizeUrlResult {
  if (!rawUrl || typeof rawUrl !== "string") return { valid: false, error: "الرابط مطلوب" };
  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:")
  ) {
    return { valid: false, error: "مخطط الرابط غير مسموح به لأسباب أمنية" };
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("\\")) {
    if (options?.allowRelative && /^\/(?![/\\])/.test(trimmed) && !trimmed.includes("..")) {
      return { valid: true, normalizedUrl: trimmed };
    }
    return { valid: false, error: "صيغة الرابط النسبية غير صالحة" };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "يجب أن يبدأ الرابط بـ http أو https" };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: "صيغة الرابط غير صالحة" };
  }
}
