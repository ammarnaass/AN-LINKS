"use client";

import React, { useEffect, useState } from "react";
import { X, CreditCard, Loader2, AlertCircle } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/features/bio/utils/modal-a11y";
import { NfcCarrier, NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";
import { NfcOrderSuccessView } from "./NfcOrderSuccessView";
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

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) {
      setSuccessOrder(null);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const carriers = carrierOptions && carrierOptions.length > 0 ? carrierOptions : DEFAULT_CARRIERS;
  const countries = shippingCountries && shippingCountries.length > 0 ? shippingCountries : DEFAULT_COUNTRIES;
  const selectedCarrier = carriers.find((c) => c.code === carrier) || carriers[0];
  const cardPrice = typeof baseCardPrice === "number" && Number.isFinite(baseCardPrice) ? baseCardPrice : 99;
  const total = cardPrice + selectedCarrier.cost;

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

      const res = await fetch("/api/nfc-card/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId, recipientName, phoneNumber, country, city, district, streetAddress, postalCode, carrier,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || t("portals.nfcModal.orderFailed"));
        return;
      }
      if (data.pending && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setSuccessOrder(data.order);
      onOrderSuccess?.(data.order);
    } catch {
      setError(t("portals.nfcModal.serverError"));
    } finally {
      setIsLoading(false);
    }
  };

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
            <div>
              <h3 id="nfc-order-modal-title" className="text-base font-bold flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                <span>{t("portals.nfcModal.title")}</span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {t("portals.nfcModal.subtitle")}
              </p>
            </div>

            {isDirty && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{t("portals.nfcModal.dirtyNotice")}</span>
              </div>
            )}

            {error && <div className="p-2.5 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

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
