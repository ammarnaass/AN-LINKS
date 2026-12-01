import crypto from "node:crypto";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";

export const ALLOWED_LINK_TYPES = new Set(["LINK", "HEADER", "YOUTUBE", "SPOTIFY"]);
export const ALLOWED_BENTO_SPANS = new Set(["1x1", "2x1", "1x2", "2x2"]);
export const MAX_LINK_TITLE_LENGTH = 100;
export const MAX_LINK_PIN_LENGTH = 8;
export const MAX_BATCH_LINKS = 200;
export const MAX_BATCH_SOCIALS = 25;
export const MAX_STYLE_FIELD_LENGTH = 64;

export function parseSafeStyleField(
  raw: unknown,
  label = "النمط"
): { valid: boolean; value: string | null | undefined; error?: string } {
  if (raw === undefined) return { valid: true, value: undefined };
  if (raw === null || raw === "") return { valid: true, value: null };
  if (typeof raw !== "string") {
    return { valid: false, value: undefined, error: `قيمة ${label} غير صالحة` };
  }
  const clean = raw.trim();
  if (!clean) return { valid: true, value: null };
  if (clean.length > MAX_STYLE_FIELD_LENGTH) {
    return { valid: false, value: undefined, error: `قيمة ${label} طويلة جداً` };
  }
  if (/[<>;]/.test(clean) || /(?:url\s*\(|expression\s*\(|javascript:)/i.test(clean)) {
    return { valid: false, value: undefined, error: `قيمة ${label} تحتوي على رموز غير مسموح بها` };
  }
  return { valid: true, value: clean };
}

export function parseOptionalDate(
  raw: unknown,
  label = "التاريخ"
): { valid: boolean; value: Date | null; error?: string } {
  if (raw === null || raw === undefined || raw === "") {
    return { valid: true, value: null };
  }
  if (typeof raw !== "string" && !(raw instanceof Date)) {
    return { valid: false, value: null, error: `${label} غير صالح` };
  }
  const parsed = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, value: null, error: `صيغة ${label} غير صالحة` };
  }
  return { valid: true, value: parsed };
}

export function validateLinkScheduleRange(
  start: Date | null | undefined,
  end: Date | null | undefined
): string | null {
  if (start && end && start.getTime() > end.getTime()) {
    return "تاريخ انتهاء الجدولة يجب أن يكون بعد تاريخ البدء";
  }
  return null;
}

/**
 * Signs a short-lived unlock token for PIN-protected `/go/[id]` redirects
 * so raw PIN values do not appear in browser history or server access logs.
 */
export function createSignedLinkUnlockToken(linkId: string, ttlSeconds = 300): string {
  const secret = resolveMediaEntitlementSecret();
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ id: linkId, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySignedLinkUnlockToken(token: string | null | undefined, expectedLinkId: string): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  try {
    const secret = resolveMediaEntitlementSecret();
    const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      id?: string;
      exp?: number;
    };
    if (decoded.id !== expectedLinkId) return false;
    if (typeof decoded.exp !== "number" || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}
