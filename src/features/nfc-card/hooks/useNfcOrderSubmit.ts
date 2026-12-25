"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { createNfcCardOrderRequest } from "../services/nfc-card.client";
import type { NfcOrderDraftState } from "./useNfcOrderDraft";
import type { NfcOrderQuoteState } from "./useNfcOrderQuote";

interface UseNfcOrderSubmitParams {
  cardId?: string;
  cardMaterial?: string;
  isDirty: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
  draft: NfcOrderDraftState;
  quoteState: NfcOrderQuoteState;
}

/** Handles two-step submission, save-before-order guard, live redirect, and order creation. */
export function useNfcOrderSubmit({
  cardId,
  cardMaterial,
  isDirty,
  onSaveBeforeOrder,
  onOrderSuccess,
  draft,
  quoteState,
}: UseNfcOrderSubmitParams) {
  const { t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<NfcOrderDTO | null>(null);

  const {
    step,
    setStep,
    quantity,
    couponCode,
    orderNotes,
    recipientName,
    phoneNumber,
    country,
    city,
    district,
    streetAddress,
    postalCode,
    carrier,
  } = draft;
  const { quote, isQuoting, appliedCoupon, setAppliedCoupon, refreshQuote } = quoteState;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isQuoting) return;

    if (step === 1) {
      const pendingTyped = couponCode.trim().toUpperCase();
      if (pendingTyped !== appliedCoupon) {
        setAppliedCoupon(pendingTyped);
        const latest = await refreshQuote(pendingTyped);
        if (pendingTyped && latest?.couponError) return;
      }
      if (isDirty && onSaveBeforeOrder) {
        setIsLoading(true);
        const savedOk = await onSaveBeforeOrder().finally(() => setIsLoading(false));
        if (!savedOk) {
          setError(t("portals.nfcModal.saveFirstError"));
          return;
        }
      }
      setStep(2);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (isDirty && onSaveBeforeOrder) {
        const savedOk = await onSaveBeforeOrder();
        if (!savedOk) {
          setError(t("portals.nfcModal.saveFirstError"));
          return;
        }
      }

      const { ok, status, data } = await createNfcCardOrderRequest({
        cardId,
        recipientName,
        phoneNumber,
        country,
        city,
        district,
        streetAddress,
        postalCode,
        carrier,
        quantity,
        couponCode: appliedCoupon || undefined,
        orderNotes: orderNotes.trim() || undefined,
        currency: activeCurrency.code,
        idempotencyKey: idempotencyKey || undefined,
        expectedMaterial: cardMaterial,
        expectedTotalAmount: quote?.totalAmount,
        expectedConfigVersion: quote?.configVersion,
      });
      if (!ok || !data.success) {
        setError(data.error || t("portals.nfcModal.orderFailed"));
        if (status === 409) void refreshQuote(appliedCoupon);
        return;
      }
      if (data.pending && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setSuccessOrder(data.order as NfcOrderDTO);
      onOrderSuccess?.(data.order as NfcOrderDTO);
    } catch {
      setError(t("portals.nfcModal.serverError"));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    idempotencyKey,
    setIdempotencyKey,
    isLoading,
    error,
    setError,
    successOrder,
    setSuccessOrder,
    handleSubmit,
  };
}

export type NfcOrderSubmitState = ReturnType<typeof useNfcOrderSubmit>;
