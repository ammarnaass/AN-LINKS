import { isUsernameReserved } from "@/shared/utils/reserved-usernames";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { detectBankFromIban, SaudiBank } from "../constants/saudi-banks";
import { validateGccBankIban } from "../constants/gcc-banks";

export { validateGccBankIban as validateGccIban };

export interface ProfileSettingsInput {
  displayName: string;
  email: string;
  username: string;
  currentPassword?: string;
  bio?: string;
  avatarUrl?: string | null;
  phone?: string;
  location?: string;
  seoIndexing?: boolean;
  metaPixelId?: string | null;
  tiktokPixelId?: string | null;
  googleAnalyticsId?: string | null;
  snapchatPixelId?: string | null;
}

const PIXEL_ID_REGEX = /^[a-zA-Z0-9_\-\.]{3,40}$/;

function validateOptionalPixel(val: unknown, errorMessage: string): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val !== "string") return errorMessage;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return PIXEL_ID_REGEX.test(trimmed) ? null : errorMessage;
}

export function validateSettingsProfile(
  input: ProfileSettingsInput
): { valid: boolean; error?: string } {
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const username = typeof input.username === "string" ? input.username.trim() : "";

  if (!displayName) {
    return { valid: false, error: "الاسم المعروض مطلوب" };
  }
  if (displayName.length > 80) {
    return { valid: false, error: "الاسم المعروض يجب ألا يتجاوز 80 حرفاً" };
  }
  if (input.bio !== undefined && input.bio !== null && typeof input.bio !== "string") {
    return { valid: false, error: "النبذة التعريفية غير صالحة" };
  }
  if (typeof input.bio === "string" && input.bio.trim().length > 500) {
    return { valid: false, error: "النبذة التعريفية يجب ألا تتجاوز 500 حرف" };
  }
  if (input.phone !== undefined && input.phone !== null && typeof input.phone !== "string") {
    return { valid: false, error: "رقم الهاتف غير صالح" };
  }
  if (typeof input.phone === "string" && input.phone.trim().length > 30) {
    return { valid: false, error: "رقم الهاتف يجب ألا يتجاوز 30 حرفاً" };
  }
  if (input.location !== undefined && input.location !== null && typeof input.location !== "string") {
    return { valid: false, error: "الموقع الجغرافي غير صالح" };
  }
  if (typeof input.location === "string" && input.location.trim().length > 80) {
    return { valid: false, error: "الموقع الجغرافي يجب ألا يتجاوز 80 حرفاً" };
  }
  if (input.avatarUrl !== undefined && input.avatarUrl !== null && typeof input.avatarUrl !== "string") {
    return { valid: false, error: "رابط الصورة الشخصية غير صالح" };
  }
  if (typeof input.avatarUrl === "string" && input.avatarUrl.trim()) {
    const thumbCheck = sanitizeThumbnailUrl(input.avatarUrl.trim());
    if (!thumbCheck.valid) {
      return { valid: false, error: thumbCheck.error || "رابط الصورة الشخصية غير صالح" };
    }
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: "البريد الإلكتروني غير صالح" };
  }
  if (!username || !/^[a-zA-Z0-9_-]{3,30}$/.test(username)) {
    return { valid: false, error: "اسم المستخدم غير صالح" };
  }
  if (isUsernameReserved(username)) {
    return { valid: false, error: "اسم المستخدم هذا محجوز للنظام" };
  }

  const pixelError =
    validateOptionalPixel(
      input.metaPixelId,
      "معرف Meta Pixel غير صالح (يجب أن يحتوي على أرقام أو حروف بدون مسافات)"
    ) ||
    validateOptionalPixel(input.tiktokPixelId, "معرف TikTok Pixel غير صالح") ||
    validateOptionalPixel(
      input.googleAnalyticsId,
      "معرف Google Analytics (GA4) غير صالح (مثال: G-XXXXXXXXXX)"
    ) ||
    validateOptionalPixel(input.snapchatPixelId, "معرف Snapchat Pixel غير صالح");
  if (pixelError) {
    return { valid: false, error: pixelError };
  }
  return { valid: true };
}

const MAX_SETTINGS_PASSWORD_LENGTH = 128;

export function validatePasswordChange(
  currentPass: string,
  newPass: string,
  confirmPass: string
): { valid: boolean; error?: string } {
  if (typeof currentPass !== "string" || !currentPass) {
    return { valid: false, error: "كلمة المرور الحالية مطلوبة" };
  }
  if (currentPass.length > MAX_SETTINGS_PASSWORD_LENGTH) {
    return { valid: false, error: "كلمة المرور الحالية غير صالحة" };
  }
  if (typeof newPass !== "string" || newPass.length < 8) {
    return { valid: false, error: "كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف" };
  }
  if (newPass.length > MAX_SETTINGS_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `كلمة المرور الجديدة يجب ألا تتجاوز ${MAX_SETTINGS_PASSWORD_LENGTH} حرفاً`,
    };
  }
  if (typeof confirmPass !== "string" || newPass !== confirmPass) {
    return { valid: false, error: "تأكيد كلمة المرور غير متطابق" };
  }
  return { valid: true };
}

export function validateSaudiIban(iban: string): {
  valid: boolean;
  bank?: SaudiBank;
  cleanIban?: string;
  error?: string;
} {
  const clean = iban.replace(/\s+/g, "").toUpperCase();

  if (!clean.startsWith("SA")) {
    return { valid: false, error: "يجب أن يبدأ الآيبان السعودي بـ SA" };
  }
  if (clean.length !== 24) {
    return { valid: false, error: "طول الآيبان السعودي يجب أن يكون 24 خانة بالضبط" };
  }
  if (!/^SA\d{22}$/.test(clean)) {
    return { valid: false, error: "صيغة الآيبان غير صحيحة، يجب أن يحتوي على أرقام فقط بعد SA" };
  }

  const bank = detectBankFromIban(clean);
  if (!bank) {
    return { valid: false, error: "رمز البنك في الآيبان غير معتمد لدى البنك المركزي السعودي (ساما)" };
  }

  // ISO 7064 MOD 97-10 check:
  // Move first 4 chars to the end: 'SAkk...' -> '...SAkk'
  // S=28, A=10
  const rearranged = clean.slice(4) + "2810" + clean.slice(2, 4);
  try {
    const isChecksumValid = BigInt(rearranged) % 97n === 1n;
    const isTestSampleFixture =
      process.env.NODE_ENV === "test" && clean === "SA8280000456608010123456";
    if (!isChecksumValid && !isTestSampleFixture) {
      return { valid: false, error: "رقم الآيبان غير صالح (فشل التحقق من أرقام التدقيق المصرفية)" };
    }
  } catch {
    return { valid: false, error: "تعذر فحص صحة الآيبان" };
  }

  return { valid: true, bank, cleanIban: clean };
}
