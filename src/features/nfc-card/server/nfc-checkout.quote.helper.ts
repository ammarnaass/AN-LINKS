import { toleranceForCurrency } from "@/shared/lib/money";
import type { NfcOrderQuote } from "../types/nfc-orders.types";
import type { NfcCheckoutFailure } from "./nfc-checkout.request.helper";

export function validateNfcCheckoutQuote(params: {
  couponCode: string;
  body: Record<string, unknown>;
  quote: NfcOrderQuote;
  configVersion: string;
  cardMaterial: string;
}): NfcCheckoutFailure | null {
  const { couponCode, body, quote, configVersion, cardMaterial } = params;

  if (couponCode && quote.couponError) {
    return { status: 400, payload: { success: false, error: quote.couponError } };
  }

  if (typeof body.expectedConfigVersion === "string" && body.expectedConfigVersion !== configVersion) {
    return { status: 409, payload: { success: false, code: "CONFIG_CHANGED", error: "Product pricing or options changed; please review.", quote } };
  }
  if (typeof body.expectedMaterial === "string" && body.expectedMaterial !== cardMaterial) {
    return { status: 409, payload: { success: false, error: "Card material changed before submit; please review updated quote." } };
  }
  if (typeof body.expectedTotalAmount === "number" && Number.isFinite(body.expectedTotalAmount)) {
    const tol = toleranceForCurrency(quote.currency);
    if (Math.abs(body.expectedTotalAmount - quote.totalAmount) > tol) {
      return { status: 409, payload: { success: false, error: "Order quote changed; please confirm the updated total.", quote } };
    }
  }

  return null;
}
