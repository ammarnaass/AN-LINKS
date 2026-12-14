"use client";

import React from "react";
import { X, Loader2 } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";
import { useNfcOrderModal } from "../hooks/useNfcOrderModal";
import { NfcOrderSuccessView } from "./NfcOrderSuccessView";
import { NfcOrderFormHeader } from "./NfcOrderFormHeader";
import {
  CountryOption,
  DEFAULT_CARRIERS,
  DEFAULT_COUNTRIES,
  NfcOrderFormFields,
} from "./NfcOrderFormFields";

interface NfcOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  cardId?: string;
  baseCardPrice?: number;
  carrierOptions?: NfcCarrierOption[];
  shippingCountries?: CountryOption[];
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

export function NfcOrderModal({
  isOpen,
  onClose,
  cardId,
  baseCardPrice,
  carrierOptions,
  shippingCountries,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: NfcOrderModalProps) {
  const { locale, direction, t } = useTranslation();
  const {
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
  } = useNfcOrderModal({
    isOpen,
    cardId,
    isDirty,
    onSaveBeforeOrder,
    onOrderSuccess,
  });

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const carriers = carrierOptions && carrierOptions.length > 0 ? carrierOptions : DEFAULT_CARRIERS;
  const countries = shippingCountries && shippingCountries.length > 0 ? shippingCountries : DEFAULT_COUNTRIES;
  const selectedCarrier = carriers.find((c) => c.code === carrier) || carriers[0];
  const cardPrice = typeof baseCardPrice === "number" && Number.isFinite(baseCardPrice) ? baseCardPrice : 99;
  const total = cardPrice + selectedCarrier.cost;

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nfc-order-modal-title"
        className="bg-surface-container rounded-2xl max-w-lg w-full p-6 border border-outline-variant/30 shadow-2xl relative text-on-surface max-h-[92vh] overflow-y-auto"
      >
        <button
          onClick={onClose}
          type="button"
          aria-label={t("common.close")}
          className="absolute top-4 end-4 p-1 rounded-lg text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {successOrder ? (
          <NfcOrderSuccessView order={successOrder} selectedCarrier={selectedCarrier} onClose={onClose} />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <NfcOrderFormHeader
              title={t("portals.nfcModal.title")}
              subtitle={t("portals.nfcModal.subtitle")}
              isDirty={isDirty}
              dirtyNotice={t("portals.nfcModal.dirtyNotice")}
              error={error}
            />

            <NfcOrderFormFields
              recipientName={recipientName}
              setRecipientName={setRecipientName}
              phoneNumber={phoneNumber}
              setPhoneNumber={setPhoneNumber}
              country={country}
              setCountry={setCountry}
              city={city}
              setCity={setCity}
              district={district}
              setDistrict={setDistrict}
              streetAddress={streetAddress}
              setStreetAddress={setStreetAddress}
              postalCode={postalCode}
              setPostalCode={setPostalCode}
              carrier={carrier}
              setCarrier={setCarrier}
              carriers={carriers}
              countries={countries}
              selectedCarrier={selectedCarrier}
              cardPrice={cardPrice}
              total={total}
            />

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>{t("portals.nfcModal.submitBtn")}</span>}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
