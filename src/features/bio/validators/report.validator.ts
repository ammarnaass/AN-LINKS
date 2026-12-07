import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getReportValidatorCopy, resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { ReportValidationInput, ReportValidationResult } from "../types/bio.types";

export const VALID_REPORT_REASONS = new Set([
  "phishing",
  "malware",
  "inappropriate",
  "impersonation",
  "spam",
  "other",
]);

export function validateReportInput(input: ReportValidationInput, locale?: Locale): ReportValidationResult {
  const copy = getReportValidatorCopy(resolveLocaleArg(locale));
  if (!input.username || input.username.trim().length === 0) {
    return { valid: false, error: copy.usernameRequired };
  }

  if (!input.reason || input.reason.trim().length === 0) {
    return { valid: false, error: copy.reasonRequired };
  }

  const cleanReason = input.reason.trim().toLowerCase();
  if (!VALID_REPORT_REASONS.has(cleanReason)) {
    return { valid: false, error: copy.invalidCategory };
  }

  if (input.details && input.details.trim().length > 500) {
    return { valid: false, error: copy.detailsMax };
  }

  return {
    valid: true,
    username: input.username.trim().toLowerCase(),
    reason: cleanReason,
    details: input.details ? input.details.trim() : null,
  };
}

