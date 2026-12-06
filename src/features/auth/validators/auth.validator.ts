import { getDictionary, type Locale } from "@/shared/i18n";
import { isUsernameReserved } from "@/shared/utils/reserved-usernames";
import { RegistrationInput, ValidationResult } from "../types/auth.types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 60;

export interface UsernameValidationOptions {
  required?: boolean;
  locale?: Locale;
}

export function validateUsernameFormat(
  rawUsername: string,
  optionsOrLocale?: UsernameValidationOptions | Locale
): string | null {
  const options: UsernameValidationOptions =
    typeof optionsOrLocale === "string"
      ? { locale: optionsOrLocale }
      : optionsOrLocale || {};
  const v = getDictionary(options.locale || "ar").authSecondary.validation;
  const username = (rawUsername || "").trim();

  if (!username) {
    return options.required ? v.usernameRequired : null;
  }
  if (username.length < 3) return v.usernameTooShort;
  if (username.length > 30) return v.usernameTooLong;
  if (!USERNAME_REGEX.test(username)) {
    return v.usernameInvalidChars;
  }
  if (isUsernameReserved(username)) {
    return v.usernameReserved;
  }
  return null;
}

export function validateRegistrationInput(
  input: RegistrationInput,
  locale: Locale = "ar"
): ValidationResult {
  const v = getDictionary(locale).authSecondary.validation;
  const errors: string[] = [];

  // Validate Email
  if (!input.email || !EMAIL_REGEX.test(input.email.trim()) || input.email.trim().length > 254) {
    errors.push(v.invalidEmail);
  }

  // Validate Password (bcrypt safely hashes <= 72 bytes, enforce upper bound <= 128 chars)
  if (!input.password || input.password.length < 8) {
    errors.push(v.passwordTooShort);
  } else if (input.password.length > MAX_PASSWORD_LENGTH) {
    errors.push(v.passwordTooLong.replace("{max}", String(MAX_PASSWORD_LENGTH)));
  }

  // Validate Username (required on registration)
  const uError = validateUsernameFormat(input.username, { required: true, locale });
  if (uError) {
    errors.push(uError);
  }

  // Validate Display Name
  const trimmedDisplay = (input.displayName || "").trim();
  if (!trimmedDisplay) {
    errors.push(v.displayNameRequired);
  } else if (trimmedDisplay.length > MAX_DISPLAY_NAME_LENGTH) {
    errors.push(v.displayNameTooLong.replace("{max}", String(MAX_DISPLAY_NAME_LENGTH)));
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
