import {
  type SanitizeUrlResult,
  appendTrackingParams,
  sanitizeSafeNavigationUrl,
} from "./url-navigation.utils";

export type { SanitizeUrlResult };
export { appendTrackingParams, sanitizeSafeNavigationUrl };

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
const LOCAL_UPLOAD_PATH_REGEX = /^\/uploads\/[a-zA-Z0-9._/-]+$/;

export function sanitizeUrl(rawUrl: string): SanitizeUrlResult {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "الرابط مطلوب" };
  }

  let trimmed = rawUrl.trim();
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

  if (!/^https?:\/\//i.test(trimmed)) trimmed = `https://${trimmed}`;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "يجب أن يبدأ الرابط بـ http أو https" };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return { valid: false, error: "لا يمكن استخدام روابط localhost" };
    }
    if (IPV4_REGEX.test(hostname) || (hostname.startsWith("[") && IPV6_REGEX.test(hostname))) {
      return { valid: false, error: "لا يُسمح باستخدام عناوين IP المباشرة" };
    }
    if (BLOCKED_SHORTENERS.has(hostname)) {
      return { valid: false, error: "لا يُسمح باستخدام خدمات تقصير الروابط لمنع التصيد الاحتيالي" };
    }
    if (!hostname.includes(".") || hostname.startsWith(".") || hostname.endsWith(".")) {
      return { valid: false, error: "صيغة النطاق غير صالحة" };
    }

    let normalized = parsed.toString();
    if (parsed.pathname === "/" && !parsed.search && !parsed.hash && !trimmed.endsWith("/")) {
      normalized = normalized.replace(/\/$/, "");
    }
    return { valid: true, normalizedUrl: normalized };
  } catch {
    return { valid: false, error: "صيغة الرابط غير صالحة" };
  }
}

/** Strictly validates thumbnail URLs: only local `/uploads/...` files or safe external http(s) URLs. */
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
