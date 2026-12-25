"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { useNfcCheckoutReturn } from "./useNfcCheckoutReturn";
import { useNfcOrdersMetadata } from "./useNfcOrdersMetadata";

/** State, handlers, and pricing derived data for the dashboard NFC studio page. */
export function useNfcDashboard() {
  const { locale, t } = useTranslation();
  const { activeCurrency, formatPrice } = useUserCurrency();
  const { paidOrderId, checkoutBanner } = useNfcCheckoutReturn(t);
  const { baseCardPrice, referenceCurrency, productConfig, carrierOptions, shippingCountries } = useNfcOrdersMetadata();
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [loadedCard, setLoadedCard] = useState<NfcCardConfigDTO | null>(null);
  const [liveQrSvg, setLiveQrSvg] = useState<string>("");
  const [reorderTarget, setReorderTarget] = useState<NfcOrderDTO | null>(null);
  const [cardId, setCardId] = useState<string | undefined>(undefined);
  const [isDirty, setIsDirty] = useState(false);
  const [trackerKey, setTrackerKey] = useState(0);
  const saveCardRef = useRef<(() => Promise<boolean>) | null>(null);

  const registerSaveHandler = useCallback((fn: () => Promise<boolean>) => {
    saveCardRef.current = fn;
  }, []);

  const handleCardLoaded = useCallback((loaded: NfcCardConfigDTO) => {
    setCardId(loaded.id);
    setLoadedCard(loaded);
  }, []);

  return {
    locale,
    t,
    activeCurrency,
    formatPrice,
    baseCardPrice,
    referenceCurrency,
    productConfig,
    carrierOptions,
    shippingCountries,
    paidOrderId,
    checkoutBanner,
    isOrderModalOpen,
    setIsOrderModalOpen,
    loadedCard,
    setLoadedCard,
    liveQrSvg,
    setLiveQrSvg,
    reorderTarget,
    setReorderTarget,
    cardId,
    setCardId,
    isDirty,
    setIsDirty,
    trackerKey,
    setTrackerKey,
    saveCardRef,
    registerSaveHandler,
    handleCardLoaded,
  };
}
