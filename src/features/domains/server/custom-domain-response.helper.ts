import { resolveServiceErrorResponse } from "@/shared/lib/service-error";
import { CustomDomainQuotaError } from "./dns-verification.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";

/** Format custom domain status and localized DNS instruction records for the creator settings UI. */
export function buildCustomDomainStatusPayload(
  domainData: {
    customDomain: string | null;
    domainVerified: boolean;
    domainVerificationToken: string | null;
    domainVerifiedAt: Date | null;
  } | null,
  locale: Locale
) {
  const cnameNameHint =
    locale === "en" ? "@ (or subdomain)" : locale === "fr" ? "@ (ou sous-domaine)" : "@ (أو النطاق الفرعي)";

  return {
    customDomain: domainData?.customDomain || null,
    domainVerified: domainData?.domainVerified || false,
    verificationToken: domainData?.domainVerificationToken || null,
    domainVerifiedAt: domainData?.domainVerifiedAt || null,
    instructions: {
      cname: {
        type: "CNAME",
        name: cnameNameHint,
        target: "cname.anlinks.dev",
      },
      txt: {
        type: "TXT",
        name: "@",
        value: domainData?.domainVerificationToken
          ? `anlinks-verification=${domainData.domainVerificationToken}`
          : null,
      },
    },
  };
}

/** Resolve quota or service error status/message for custom domain mutations. */
export function resolveCustomDomainActionError(
  error: unknown,
  locale: Locale,
  fallbackMessage: string
) {
  const fallbackStatus = error instanceof CustomDomainQuotaError ? error.status : 400;
  return resolveServiceErrorResponse(error, locale, fallbackMessage, fallbackStatus);
}
