"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { fetchJson } from "@/shared/lib/api-client";
import { NfcCarrier, NfcOrderDTO, NfcOrderQuote } from "../types/nfc-orders.types";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import { createNfcCardOrderRequest, fetchNfcOrderQuote } from "../services/nfc-card.client";

interface UseNfcOrderModalParams {
  isOpen: boolean;
  cardId?: string;
  cardMaterial?: string;
  productConfig?: NfcProductConfig | null;
  initialReorder?: NfcOrderDTO | null;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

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
  const { t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  const [step, setStep] = useState<1 | 2>(1);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [quote, setQuote] = useState<NfcOrderQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  const [recipientName, setRecipientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [country, setCountry] = useState("SA");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [carrier, setCarrier] = useState<NfcCarrier>("SMSA");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<NfcOrderDTO | null>(null);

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
    const minQ = productConfig?.minQuantity ?? 1;
    const maxQ = productConfig?.maxQuantity ?? 50;
    const clampQ = (v: number) => Math.min(maxQ, Math.max(minQ, v));
    const firstCarrier = productConfig?.carriers.find((c) => c.isEnabled)?.code ?? "SMSA";
    const firstCountry = productConfig?.countries.find((c) => c.isEnabled)?.code ?? "SA";

    if (!isOpen) {
      setStep(1);
      setQuantity(minQ);
      setCouponCode("");
      setAppliedCoupon("");
      setOrderNotes("");
      setSuccessOrder(null);
      setError(null);
      setQuoteError(null);
      setIdempotencyKey("");
      return;
    }
    setIdempotencyKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `nfc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    );
    const hasCountry = (c?: string) => Boolean(c && (!productConfig || productConfig.countries.some((x) => x.isEnabled && x.code === c)));
    const hasCarrier = (c?: string) => Boolean(c && (!productConfig || productConfig.carriers.some((x) => x.isEnabled && x.code === c)));
    if (initialReorder) {
      setQuantity(clampQ(initialReorder.quantity ?? minQ));
      setRecipientName(initialReorder.recipientName || "");
      setPhoneNumber(initialReorder.phoneNumber || "");
      setCountry(hasCountry(initialReorder.country) ? initialReorder.country : firstCountry);
      setCity(initialReorder.city || "");
      setDistrict(initialReorder.district || "");
      setStreetAddress(initialReorder.streetAddress || "");
      setPostalCode(initialReorder.postalCode || "");
      setCarrier(hasCarrier(initialReorder.carrier) ? (initialReorder.carrier as NfcCarrier) : firstCarrier);
      setOrderNotes(initialReorder.orderNotes || "");
    } else {
      setQuantity((q) => clampQ(q));
      setCountry((prev) => (hasCountry(prev) ? prev : firstCountry));
      setCarrier((prev) => (hasCarrier(prev) ? prev : firstCarrier));
    }
  }, [isOpen, initialReorder, productConfig]);

  useEffect(() => {
    if (isOpen) void refreshQuote();
  }, [isOpen, refreshQuote]);

  useEffect(() => {
    if (!isOpen || initialReorder) return;
    if (recipientName.trim() && phoneNumber.trim()) return;
    fetchJson<{ success?: boolean; profile?: { displayName?: string; phone?: string | null } }>("/api/profile")
      .then((res) => {
        const p = res.ok && res.data.success ? res.data.profile : null;
        if (!p) return;
        if (!recipientName.trim() && p.displayName) setRecipientName(p.displayName);
        if (!phoneNumber.trim() && p.phone) setPhoneNumber(p.phone);
      })
      .catch(() => {});
  }, [isOpen, initialReorder, recipientName, phoneNumber]);

  const applyCoupon = async () => {
    const cleaned = couponCode.trim().toUpperCase();
    setAppliedCoupon(cleaned);
    await refreshQuote(cleaned);
  };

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
    step, setStep,
    quantity, setQuantity,
    couponCode, setCouponCode,
    appliedCoupon,
    orderNotes, setOrderNotes,
    quote, quoteError, isQuoting,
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
