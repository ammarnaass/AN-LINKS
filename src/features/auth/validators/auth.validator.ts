import { isUsernameReserved } from "@/shared/utils/reserved-usernames";
import { RegistrationInput, ValidationResult } from "../types/auth.types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 60;

export function validateUsernameFormat(
  rawUsername: string,
  options?: { required?: boolean }
): string | null {
  const username = (rawUsername || "").trim();
  if (!username) {
    return options?.required ? "اسم المستخدم مطلوب" : null;
  }
  if (username.length < 3) return "اسم المستخدم قصير جداً (3 أحرف على الأقل)";
  if (username.length > 30) return "اسم المستخدم يجب ألا يتجاوز 30 حرفاً";
  if (!USERNAME_REGEX.test(username)) {
    return "اسم المستخدم يجب أن يحتوي فقط على أحرف لاتينية، أرقام، شرطة (-) أو شرطة سفلية (_)";
  }
  if (isUsernameReserved(username)) {
    return "اسم المستخدم هذا محجوز مسبقاً من قِبل النظام";
  }
  return null;
}

export function validateRegistrationInput(input: RegistrationInput): ValidationResult {
  const errors: string[] = [];

  // Validate Email
  if (!input.email || !EMAIL_REGEX.test(input.email.trim()) || input.email.trim().length > 254) {
    errors.push("صيغة البريد الإلكتروني غير صالحة");
  }

  // Validate Password (bcrypt safely hashes <= 72 bytes, enforce upper bound <= 128 chars)
  if (!input.password || input.password.length < 8) {
    errors.push("يجب أن تكون كلمة المرور 8 أحرف على الأقل");
  } else if (input.password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`يجب ألا تتجاوز كلمة المرور ${MAX_PASSWORD_LENGTH} حرفاً`);
  }

  // Validate Username (required on registration)
  const uError = validateUsernameFormat(input.username, { required: true });
  if (uError) {
    errors.push(uError);
  }

  // Validate Display Name
  const trimmedDisplay = (input.displayName || "").trim();
  if (!trimmedDisplay) {
    errors.push("الاسم الظاهر مطلوب");
  } else if (trimmedDisplay.length > MAX_DISPLAY_NAME_LENGTH) {
    errors.push(`يجب ألا يتجاوز الاسم الظاهر ${MAX_DISPLAY_NAME_LENGTH} حرفاً`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
