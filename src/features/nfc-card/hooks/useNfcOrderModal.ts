"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { NfcCarrier, NfcOrderDTO } from "../types/nfc-orders.types";
import { createNfcCardOrderRequest } from "../services/nfc-card.client";

interface UseNfcOrderModalParams {
  isOpen: boolean;
  cardId?: string;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

/** Manages NFC order shipping form state and order submission. */
export function useNfcOrderModal({
  isOpen,
  cardId,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: UseNfcOrderModalParams) {
  const { t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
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

  useEffect(() => {
    if (!isOpen) {
      setSuccessOrder(null);
      setError(null);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        cardId, recipientName, phoneNumber, country, city, district, streetAddress, postalCode, carrier,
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
