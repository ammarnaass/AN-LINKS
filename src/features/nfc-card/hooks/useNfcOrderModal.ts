"use client";

import type { UseNfcOrderModalParams } from "../types/nfc-order-modal.types";
import { useNfcOrderDraft } from "./useNfcOrderDraft";
import { useNfcOrderQuote } from "./useNfcOrderQuote";
import { useNfcOrderSubmit } from "./useNfcOrderSubmit";
import { useNfcOrderFormReset } from "./useNfcOrderFormReset";
import { useNfcProfilePrefill } from "./useNfcProfilePrefill";

/** Manages 2-step NFC order modal state, idempotency, reorder prefill, quotes, and submission. */
export function useNfcOrderModal({
  isOpen,
  cardId,
  cardMaterial,
  productConfig,
  initialReorder,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: UseNfcOrderModalParams) {
  const draft = useNfcOrderDraft();
  const quoteState = useNfcOrderQuote({
    isOpen,
    cardMaterial,
    quantity: draft.quantity,
    country: draft.country,
    carrier: draft.carrier,
    couponCode: draft.couponCode,
  });
  const submitState = useNfcOrderSubmit({
    cardId,
    cardMaterial,
    isDirty,
    onSaveBeforeOrder,
    onOrderSuccess,
    draft,
    quoteState,
  });

  useNfcOrderFormReset({
    isOpen,
    productConfig,
    initialReorder,
    draft,
    quoteState,
    submitState,
  });
  useNfcProfilePrefill({
    isOpen,
    initialReorder,
    recipientName: draft.recipientName,
    phoneNumber: draft.phoneNumber,
    setRecipientName: draft.setRecipientName,
    setPhoneNumber: draft.setPhoneNumber,
  });

  return {
    step: draft.step,
    setStep: draft.setStep,
    quantity: draft.quantity,
    setQuantity: draft.setQuantity,
    couponCode: draft.couponCode,
    setCouponCode: draft.setCouponCode,
    appliedCoupon: quoteState.appliedCoupon,
    orderNotes: draft.orderNotes,
    setOrderNotes: draft.setOrderNotes,
    quote: quoteState.quote,
    quoteError: quoteState.quoteError,
    isQuoting: quoteState.isQuoting,
    applyCoupon: quoteState.applyCoupon,
    recipientName: draft.recipientName,
    setRecipientName: draft.setRecipientName,
    phoneNumber: draft.phoneNumber,
    setPhoneNumber: draft.setPhoneNumber,
    country: draft.country,
    setCountry: draft.setCountry,
    city: draft.city,
    setCity: draft.setCity,
    district: draft.district,
    setDistrict: draft.setDistrict,
    streetAddress: draft.streetAddress,
    setStreetAddress: draft.setStreetAddress,
    postalCode: draft.postalCode,
    setPostalCode: draft.setPostalCode,
    carrier: draft.carrier,
    setCarrier: draft.setCarrier,
    isLoading: submitState.isLoading,
    error: submitState.error,
    successOrder: submitState.successOrder,
    handleSubmit: submitState.handleSubmit,
  };
}

export type NfcOrderModalState = ReturnType<typeof useNfcOrderModal>;
