import crypto from "node:crypto";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";

const LINK_FIELD_LABELS: Record<Locale, Record<string, string>> = {
  ar: {
    customBgColor: "لون الخلفية",
    customTextColor: "لون النص",
    customBorderColor: "لون الإطار",
    customShadow: "الظل",
    scheduledStart: "تاريخ البدء",
    scheduledEnd: "تاريخ الانتهاء",
    style: "النمط",
    date: "التاريخ",
  },
  en: {
    customBgColor: "background color",
    customTextColor: "text color",
    customBorderColor: "border color",
    customShadow: "shadow",
    scheduledStart: "start date",
    scheduledEnd: "end date",
    style: "style",
    date: "date",
  },
  fr: {
    customBgColor: "couleur de fond",
    customTextColor: "couleur du texte",
    customBorderColor: "couleur de bordure",
    customShadow: "ombre",
    scheduledStart: "date de début",
    scheduledEnd: "date de fin",
    style: "style",
    date: "date",
  },
};

function resolveFieldLabel(labelOrKey: string, locale: Locale): string {
  return LINK_FIELD_LABELS[locale]?.[labelOrKey] || labelOrKey;
}

export const ALLOWED_LINK_TYPES = new Set(["LINK", "HEADER", "YOUTUBE", "SPOTIFY"]);
export const ALLOWED_BENTO_SPANS = new Set(["1x1", "2x1", "1x2", "2x2"]);
export const MAX_LINK_TITLE_LENGTH = 100;
export const MAX_LINK_PIN_LENGTH = 8;
export const MAX_BATCH_LINKS = 200;
export const MAX_BATCH_SOCIALS = 25;
export const MAX_STYLE_FIELD_LENGTH = 64;

export function parseSafeStyleField(
  raw: unknown,
  label = "style",
  locale: Locale = "ar"
): { valid: boolean; value: string | null | undefined; error?: string } {
  if (raw === undefined) return { valid: true, value: undefined };
  if (raw === null || raw === "") return { valid: true, value: null };
  const resolved = resolveFieldLabel(label, locale);
  const copy = {
    ar: {
      bad: `قيمة ${resolved} غير صالحة`,
      long: `قيمة ${resolved} طويلة جداً`,
      chars: `قيمة ${resolved} تحتوي على رموز غير مسموح بها`,
    },
    en: {
      bad: `Invalid ${resolved} value`,
      long: `${resolved} value is too long`,
      chars: `${resolved} contains disallowed characters`,
    },
    fr: {
      bad: `Valeur de ${resolved} invalide`,
      long: `Valeur de ${resolved} trop longue`,
      chars: `${resolved} contient des caractères non autorisés`,
    },
  }[locale];

  if (typeof raw !== "string") {
    return { valid: false, value: undefined, error: copy.bad };
  }
  const clean = raw.trim();
  if (!clean) return { valid: true, value: null };
  if (clean.length > MAX_STYLE_FIELD_LENGTH) {
    return { valid: false, value: undefined, error: copy.long };
  }
  if (/[<>;]/.test(clean) || /(?:url\s*\(|expression\s*\(|javascript:)/i.test(clean)) {
    return { valid: false, value: undefined, error: copy.chars };
  }
  return { valid: true, value: clean };
}

export function parseOptionalDate(
  raw: unknown,
  label = "date",
  locale: Locale = "ar"
): { valid: boolean; value: Date | null; error?: string } {
  if (raw === null || raw === undefined || raw === "") {
    return { valid: true, value: null };
  }
  const resolved = resolveFieldLabel(label, locale);
  const badMsg =
    locale === "en"
      ? `Invalid ${resolved}`
      : locale === "fr"
        ? `${resolved} invalide`
        : `${resolved} غير صالح`;
  if (typeof raw !== "string" && !(raw instanceof Date)) {
    return { valid: false, value: null, error: badMsg };
  }
  const parsed = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, value: null, error: badMsg };
  }
  return { valid: true, value: parsed };
}

export function validateLinkScheduleRange(
  start: Date | null | undefined,
  end: Date | null | undefined,
  locale: Locale = "ar"
): string | null {
  if (start && end && start.getTime() > end.getTime()) {
    return locale === "en"
      ? "Schedule end date must be after start date"
      : locale === "fr"
        ? "La date de fin doit être postérieure à la date de début"
        : "تاريخ انتهاء الجدولة يجب أن يكون بعد تاريخ البدء";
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
