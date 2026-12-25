import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { executeBioStoreCheckout } from "./bio-checkout-exec.helper";

export interface BioCheckoutApiOutcome {
  status: number;
  payload: unknown;
  claimSig?: string | null;
}

/** Map a thrown bio checkout error to the localized HTTP response used by the public route. */
export function mapBioCheckoutError(error: unknown, locale: Locale): BioCheckoutApiOutcome {
  const errorT = getPublicApiCopy(locale);
  if (error instanceof Error && error.message === "STOCK_EXHAUSTED") {
    return { status: 409, payload: { success: false, error: errorT.stockExhausted } };
  }
  if (error instanceof Error && error.message === "COUPON_LIMIT_REACHED") {
    return { status: 400, payload: { success: false, error: errorT.couponLimitReached } };
  }
  if (error instanceof Error && error.message === "CURRENCY_MISMATCH") {
    return { status: 400, payload: { success: false, error: errorT.currencyMismatch } };
  }
  console.error("Digital checkout error:", error);
  return { status: 500, payload: { success: false, error: errorT.checkoutFailed } };
}

/** Execute a public bio store checkout and map thrown domain errors to localized HTTP outcomes. */
export async function executeBioStoreCheckoutRequest(params: {
  username: string;
  body: Record<string, unknown>;
  reqLocale: Locale;
  countryHeader: string | null;
  origin: string;
  rawRefCode: string | null;
  errorLocale?: Locale;
}): Promise<BioCheckoutApiOutcome> {
  try {
    const result = await executeBioStoreCheckout(params);
    if (!result.ok) {
      return {
        status: result.status,
        payload: { success: false, error: result.error },
      };
    }
    return { status: 200, payload: result.payload, claimSig: result.claimSig };
  } catch (error) {
    return mapBioCheckoutError(error, params.errorLocale ?? params.reqLocale);
  }
}
