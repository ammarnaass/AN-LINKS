"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { NfcCarrier, NfcOrderDTO, NfcOrderQuote } from "../types/nfc-orders.types";
import { createNfcCardOrderRequest, fetchNfcOrderQuote } from "../services/nfc-card.client";

interface UseNfcOrderModalParams {
  isOpen: boolean;
  cardId?: string;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

/** Manages 2-step NFC order modal state, live server quotes, coupons, and submission. */
export function useNfcOrderModal({
  isOpen,
  cardId,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: UseNfcOrderModalParams) {
  const { t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  const [step, setStep] = useState<1 | 2>(1);
  const [quantity, setQuantity] = useState(1);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [quote, setQuote] = useState<NfcOrderQuote | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  const [recipientName, setRecipientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [country, setCountry] = useState("SA");
  const [city, setCity] = useState(() => t("portals.nfcModal.defaultCity"));
  const [district, setDistrict] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [carrier, setCarrier] = useState<NfcCarrier>("SMSA");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<NfcOrderDTO | null>(null);

  const refreshQuote = useCallback(
    async (overrideCoupon?: string) => {
      if (!isOpen) return;
      setIsQuoting(true);
      try {
        const res = await fetchNfcOrderQuote({
          quantity,
          country,
          carrier,
          couponCode: overrideCoupon !== undefined ? overrideCoupon : appliedCoupon,
          currency: activeCurrency.code,
        });
        if (res.ok && res.data.success && res.data.quote) {
          setQuote(res.data.quote);
        }
      } finally {
        setIsQuoting(false);
      }
    },
    [isOpen, quantity, country, carrier, appliedCoupon, activeCurrency.code]
  );

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setSuccessOrder(null);
      setError(null);
      return;
    }
    void refreshQuote();
  }, [isOpen, refreshQuote]);

  const applyCoupon = async () => {
    const cleaned = couponCode.trim().toUpperCase();
    setAppliedCoupon(cleaned);
    await refreshQuote(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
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

      const { ok, data } = await createNfcCardOrderRequest({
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
      });
      if (!ok || !data.success) {
        setError(data.error || t("portals.nfcModal.orderFailed"));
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
    step, setStep,
    quantity, setQuantity,
    couponCode, setCouponCode,
    appliedCoupon,
    orderNotes, setOrderNotes,
    quote, isQuoting,
    applyCoupon,
    recipientName, setRecipientName,
    phoneNumber, setPhoneNumber,
    country, setCountry,
    city, setCity,
    district, setDistrict,
    streetAddress, setStreetAddress,
    postalCode, setPostalCode,
    carrier, setCarrier,
    isLoading,
    error,
    successOrder,
    handleSubmit,
  };
}
