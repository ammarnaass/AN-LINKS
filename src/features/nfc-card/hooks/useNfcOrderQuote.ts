"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcCarrier, NfcOrderQuote } from "../types/nfc-orders.types";
import { fetchNfcOrderQuote } from "../services/nfc-card.client";

interface UseNfcOrderQuoteParams {
  isOpen: boolean;
  cardMaterial?: string;
  quantity: number;
  country: string;
  carrier: NfcCarrier;
  couponCode: string;
}

/** Owns live quote state, coupon application, and refresh calls for the NFC order modal. */
export function useNfcOrderQuote({
  isOpen,
  cardMaterial,
  quantity,
  country,
  carrier,
  couponCode,
}: UseNfcOrderQuoteParams) {
  const { t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [quote, setQuote] = useState<NfcOrderQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  const refreshQuote = useCallback(
    async (overrideCoupon?: string): Promise<NfcOrderQuote | null> => {
      if (!isOpen) return null;
      setIsQuoting(true);
      setQuoteError(null);
      try {
        const res = await fetchNfcOrderQuote({
          material: cardMaterial,
          quantity,
          country,
          carrier,
          couponCode: overrideCoupon !== undefined ? overrideCoupon : appliedCoupon,
          currency: activeCurrency.code,
        });
        if (res.ok && res.data.success && res.data.quote) {
          setQuote(res.data.quote);
          return res.data.quote;
        }
        setQuoteError(res.data.error || t("portals.nfcModal.serverError"));
        return null;
      } catch {
        setQuoteError(t("portals.nfcModal.serverError"));
        return null;
      } finally {
        setIsQuoting(false);
      }
    },
    [isOpen, cardMaterial, quantity, country, carrier, appliedCoupon, activeCurrency.code, t]
  );

  useEffect(() => {
    if (isOpen) void refreshQuote();
  }, [isOpen, refreshQuote]);

  const applyCoupon = async () => {
    const cleaned = couponCode.trim().toUpperCase();
    setAppliedCoupon(cleaned);
    await refreshQuote(cleaned);
  };

  return {
    quote,
    quoteError,
    isQuoting,
    appliedCoupon,
    setAppliedCoupon,
    setQuoteError,
    refreshQuote,
    applyCoupon,
  };
}

export type NfcOrderQuoteState = ReturnType<typeof useNfcOrderQuote>;
