import { fetchVerifiedAuthSession } from "../services/auth-flows.client";

const NEXTAUTH_ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  AccessDenied: "تعذر إتمام تسجيل الدخول. يرجى التحقق من حالة الحساب أو الصلاحيات.",
  OAuthSignin: "تعذر بدء عملية تسجيل الدخول عبر المزود الخارجي.",
  OAuthCallback: "تعذر التحقق من استجابة مزود تسجيل الدخول.",
  OAuthCreateAccount: "تعذر إنشاء حساب عبر مزود تسجيل الدخول الخارجي.",
  OAuthAccountNotLinked:
    "هذا البريد الإلكتروني مسجل مسبقاً بطريقة دخول أخرى. يرجى تسجيل الدخول بالبريد وكلمة المرور.",
  Callback: "حدث خطأ أثناء العودة من مزود المصادقة.",
  SessionRequired: "يرجى تسجيل الدخول للمتابعة.",
  SessionExpired: "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.",
  Configuration: "إعدادات المصادقة غير مكتملة. يرجى التواصل مع الإدارة.",
};

/**
 * Maps NextAuth / query ?error= codes to localized messages without reflecting arbitrary text.
 */
export function translateAuthErrorCode(
  code?: string | null,
  t?: (key: string) => string
): string | null {
  if (!code || typeof code !== "string") return null;
  const trimmed = code.trim();
  if (!trimmed) return null;
  const isKnown = Object.prototype.hasOwnProperty.call(NEXTAUTH_ERROR_MESSAGES, trimmed);
  if (t) {
    return isKnown ? t(`auth.errors.${trimmed}`) : t("auth.errors.generic");
  }
  return (
    NEXTAUTH_ERROR_MESSAGES[trimmed] ??
    "تعذر إتمام تسجيل الدخول. يرجى المحاولة مرة أخرى."
  );
}

/**
 * Reads and URI-decodes a client cookie value safely.
 */
export function readDecodedCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  if (!raw) return undefined;
  try {
    return decodeURIComponent(raw).trim() || undefined;
  } catch {
    return raw.trim() || undefined;
  }
}

/**
 * Ensures post-login callbackUrl stays strictly inside the current origin (no protocol/open redirects).
 */
export function sanitizeCallbackUrl(
  raw?: string | null,
  fallback = "/dashboard"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://anlinks.local");
    if (parsed.origin !== "https://anlinks.local") {
      return fallback;
    }
    if (
      /^\/(login|register)(\/|$)/.test(parsed.pathname) ||
      parsed.pathname === "/api/auth/signout" ||
      parsed.pathname === "/api/auth/clear-session"
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

const PRESERVED_AUTH_PARAMS = ["callbackUrl", "plan", "ref", "username"] as const;

/**
 * Preserves routing/attribution query parameters when switching between /login and /register.
 */
export function buildPreservedAuthHref(
  targetPath: "/login" | "/register" | "/forgot-password" | "/reset-password",
  searchParams?: { get: (key: string) => string | null } | null
): string {
  if (!searchParams) return targetPath;
  const nextParams = new URLSearchParams();
  for (const key of PRESERVED_AUTH_PARAMS) {
    const val = searchParams.get(key);
    if (val && val.trim()) nextParams.set(key, val.trim());
  }
  const qs = nextParams.toString();
  return qs ? `${targetPath}?${qs}` : targetPath;
}

/**
 * Resolves the safe post-auth redirect URL honoring explicit callbackUrl or paid ?plan= selection.
 */
export function resolvePostAuthDestination(
  searchParams?: { get: (key: string) => string | null } | null,
  defaultDest = "/dashboard"
): string {
  const rawCallbackUrl = searchParams?.get("callbackUrl");
  const planParam = searchParams?.get("plan")?.trim().toLowerCase();
  const planFallback =
    planParam && planParam !== "free" && /^[a-z0-9_-]{2,32}$/.test(planParam)
      ? `/checkout?plan=${encodeURIComponent(planParam)}`
      : defaultDest;
  return sanitizeCallbackUrl(rawCallbackUrl, planFallback);
}

/**
 * Fetches the verified session role after login and guards /admin redirects for non-admin users.
 */
export async function resolveVerifiedPostLoginDestination(
  searchParams?: { get: (key: string) => string | null } | null
): Promise<string> {
  let verifiedRole: "ADMIN" | "USER" = "USER";
  try {
    const { ok, data: sessJson } = await fetchVerifiedAuthSession();
    if (ok && sessJson?.user?.role === "ADMIN") verifiedRole = "ADMIN";
  } catch {
    // Fall back cleanly to default USER navigation if session fetch fails
  }
  const defaultDest = verifiedRole === "ADMIN" ? "/admin" : "/dashboard";
  const candidate = resolvePostAuthDestination(searchParams, defaultDest);
  return verifiedRole !== "ADMIN" && candidate.startsWith("/admin") ? "/dashboard" : candidate;
}
