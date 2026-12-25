"use client";

import { useEffect } from "react";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCarrier, NfcOrderDTO } from "../types/nfc-orders.types";
import type { NfcOrderDraftState } from "./useNfcOrderDraft";
import type { NfcOrderQuoteState } from "./useNfcOrderQuote";
import type { NfcOrderSubmitState } from "./useNfcOrderSubmit";

interface UseNfcOrderFormResetParams {
  isOpen: boolean;
  productConfig?: NfcProductConfig | null;
  initialReorder?: NfcOrderDTO | null;
  draft: NfcOrderDraftState;
  quoteState: NfcOrderQuoteState;
  submitState: NfcOrderSubmitState;
}

/** Resets the order modal on close and prefills/clamps fields whenever it opens. */
export function useNfcOrderFormReset({
  isOpen,
  productConfig,
  initialReorder,
  draft,
  quoteState,
  submitState,
}: UseNfcOrderFormResetParams) {
  useEffect(() => {
    const minQ = productConfig?.minQuantity ?? 1;
    const maxQ = productConfig?.maxQuantity ?? 50;
    const clampQ = (v: number) => Math.min(maxQ, Math.max(minQ, v));
    const firstCarrier = productConfig?.carriers.find((c) => c.isEnabled)?.code ?? "SMSA";
    const firstCountry = productConfig?.countries.find((c) => c.isEnabled)?.code ?? "SA";

    if (!isOpen) {
      draft.setStep(1);
      draft.setQuantity(minQ);
      draft.setCouponCode("");
      quoteState.setAppliedCoupon("");
      draft.setOrderNotes("");
      submitState.setSuccessOrder(null);
      submitState.setError(null);
      quoteState.setQuoteError(null);
      submitState.setIdempotencyKey("");
      return;
    }
    submitState.setIdempotencyKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `nfc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    );
    const hasCountry = (c?: string) => Boolean(c && (!productConfig || productConfig.countries.some((x) => x.isEnabled && x.code === c)));
    const hasCarrier = (c?: string) => Boolean(c && (!productConfig || productConfig.carriers.some((x) => x.isEnabled && x.code === c)));
    if (initialReorder) {
      draft.setQuantity(clampQ(initialReorder.quantity ?? minQ));
      draft.setRecipientName(initialReorder.recipientName || "");
      draft.setPhoneNumber(initialReorder.phoneNumber || "");
      draft.setCountry(hasCountry(initialReorder.country) ? initialReorder.country : firstCountry);
      draft.setCity(initialReorder.city || "");
      draft.setDistrict(initialReorder.district || "");
      draft.setStreetAddress(initialReorder.streetAddress || "");
      draft.setPostalCode(initialReorder.postalCode || "");
      draft.setCarrier(hasCarrier(initialReorder.carrier) ? (initialReorder.carrier as NfcCarrier) : firstCarrier);
      draft.setOrderNotes(initialReorder.orderNotes || "");
    } else {
      draft.setQuantity((q) => clampQ(q));
      draft.setCountry((prev) => (hasCountry(prev) ? prev : firstCountry));
      draft.setCarrier((prev) => (hasCarrier(prev) ? prev : firstCarrier));
    }
  }, [isOpen, initialReorder, productConfig]);
}
