const BLOCKED_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "cutt.ly",
  "is.gd",
  "buff.ly",
  "ow.ly",
  "goo.gl",
  "rebrand.ly",
]);

const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;
const IPV6_REGEX = /^\[?[a-fA-F0-9:]+\]?$/;

export interface SanitizeUrlResult {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}

export function sanitizeUrl(rawUrl: string): SanitizeUrlResult {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "الرابط مطلوب" };
  }

  let trimmed = rawUrl.trim();

  // Block dangerous schemes immediately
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
    return { valid: false, error: "صيغة الرابط غير صالحة" };
  }

  // Prepend https:// if protocol is missing
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);

    // Only allow http and https
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "يجب أن يبدأ الرابط بـ http أو https" };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Block localhost
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return { valid: false, error: "لا يمكن استخدام روابط localhost" };
    }

    // Block raw IPv4 and IPv6
    if (IPV4_REGEX.test(hostname) || (hostname.startsWith("[") && IPV6_REGEX.test(hostname))) {
      return { valid: false, error: "لا يُسمح باستخدام عناوين IP المباشرة" };
    }

    // Block known double redirect shorteners
    if (BLOCKED_SHORTENERS.has(hostname)) {
      return { valid: false, error: "لا يُسمح باستخدام خدمات تقصير الروابط لمنع التصيد الاحتيالي" };
    }

    // Verify valid domain format (must contain at least one dot and valid characters)
    if (!hostname.includes(".") || hostname.startsWith(".") || hostname.endsWith(".")) {
      return { valid: false, error: "صيغة النطاق غير صالحة" };
    }

    // Clean normalized output: strip trailing slash only if original input did not have one and path is root
    let normalized = parsed.toString();
    if (parsed.pathname === "/" && !parsed.search && !parsed.hash) {
      if (!trimmed.endsWith("/")) {
        normalized = normalized.replace(/\/$/, "");
      }
    }

    return {
      valid: true,
      normalizedUrl: normalized,
    };
  } catch {
    return { valid: false, error: "صيغة الرابط غير صالحة" };
  }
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

/**
 * Forwards safe marketing attribution & UTM query parameters onto the destination link URL
 * without overwriting query parameters already present on the creator's target URL.
 */
export function appendTrackingParams(
  targetUrl: string,
  incomingParams: URLSearchParams
): URL {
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
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "الرابط مطلوب" };
  }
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

const LOCAL_UPLOAD_PATH_REGEX = /^\/uploads\/[a-zA-Z0-9._/-]+$/;

/**
 * Strictly validates thumbnail URLs: only local `/uploads/...` files or safe external http(s) URLs.
 * Blocks protocol-relative `//evil.com` and internal app paths like `/go/<id>`.
 */
export function sanitizeThumbnailUrl(rawUrl: string): SanitizeUrlResult {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "رابط الصورة المصغرة غير صالح" };
  }
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/")) {
    if (LOCAL_UPLOAD_PATH_REGEX.test(trimmed) && !trimmed.includes("..")) {
      return { valid: true, normalizedUrl: trimmed };
    }
    return { valid: false, error: "رابط الصورة المصغرة المحلي غير صالح" };
  }
  return sanitizeUrl(trimmed);
}


