"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcCarrier, NfcCarrierOption, NfcOrderQuote } from "../types/nfc-orders.types";
import type { CountryOption } from "./NfcOrderFormFields";
import { NfcOrderFormFields } from "./NfcOrderFormFields";
import { NfcOrderStepReview } from "./NfcOrderStepReview";

interface NfcOrderStepContentProps {
  step: 1 | 2;
  card?: NfcCardConfigDTO | null;
  productConfig?: NfcProductConfig | null;
  liveQrSvg?: string;
  quantity: number;
  setQuantity: (q: number) => void;
  couponCode: string;
  setCouponCode: (v: string) => void;
  onApplyCoupon: () => void;
  quote: NfcOrderQuote | null;
  quoteError: string | null;
  isQuoting: boolean;
  recipientName: string;
  setRecipientName: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  country: string;
  setCountry: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  district: string;
  setDistrict: (v: string) => void;
  streetAddress: string;
  setStreetAddress: (v: string) => void;
  postalCode: string;
  setPostalCode: (v: string) => void;
  carrier: NfcCarrier;
  setCarrier: (v: NfcCarrier) => void;
  carriers: NfcCarrierOption[];
  countries: CountryOption[];
  selectedCarrier: NfcCarrierOption;
  orderNotes: string;
  setOrderNotes: (v: string) => void;
}

export function NfcOrderStepContent({
  step,
  card,
  productConfig,
  liveQrSvg,
  quantity,
  setQuantity,
  couponCode,
  setCouponCode,
  onApplyCoupon,
  quote,
  quoteError,
  isQuoting,
  recipientName,
  setRecipientName,
  phoneNumber,
  setPhoneNumber,
  country,
  setCountry,
  city,
  setCity,
  district,
  setDistrict,
  streetAddress,
  setStreetAddress,
  postalCode,
  setPostalCode,
  carrier,
  setCarrier,
  carriers,
  countries,
  selectedCarrier,
  orderNotes,
  setOrderNotes,
}: NfcOrderStepContentProps) {
  const { locale } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  if (step === 1) {
    return (
      <NfcOrderStepReview
        card={card}
        productConfig={productConfig}
        liveQrSvg={liveQrSvg}
        quantity={quantity}
        setQuantity={setQuantity}
        couponCode={couponCode}
        setCouponCode={setCouponCode}
        onApplyCoupon={onApplyCoupon}
        quote={quote}
        quoteError={quoteError}
        isQuoting={isQuoting}
      />
    );
  }

  return (
    <>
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
        quote={quote}
      />
      <div className="space-y-1">
        <label className="text-[11px] font-semibold text-on-surface-variant block">
          {l("ملاحظات الطلب أو التوصيل (اختياري)", "Order / Delivery Notes (optional)", "Notes de livraison (optionnel)")}
        </label>
        <textarea
          rows={2}
          maxLength={400}
          value={orderNotes}
          onChange={(e) => setOrderNotes(e.target.value)}
          placeholder={l("تفضيلات التوصيل أو تعليمات إضافية...", "Delivery instructions or special note...", "Instructions de livraison...")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary resize-none"
        />
      </div>
    </>
  );
}
