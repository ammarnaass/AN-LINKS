"use client";

import React from "react";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcCarrierOption } from "../types/nfc-orders.types";
import type { CountryOption } from "./NfcOrderFormFields";
import type { NfcOrderModalState } from "../hooks/useNfcOrderModal";
import { NfcOrderFormHeader } from "./NfcOrderFormHeader";
import { NfcOrderProgressSteps } from "./NfcOrderProgressSteps";
import { NfcOrderStepContent } from "./NfcOrderStepContent";
import { NfcOrderModalFooter } from "./NfcOrderModalFooter";

interface NfcOrderModalFormProps {
  order: NfcOrderModalState;
  card?: NfcCardConfigDTO | null;
  productConfig?: NfcProductConfig | null;
  liveQrSvg?: string;
  carriers: NfcCarrierOption[];
  countries: CountryOption[];
  selectedCarrier: NfcCarrierOption;
  title: string;
  subtitle: string;
  isDirty: boolean;
  dirtyNotice: string;
}

export function NfcOrderModalForm({
  order,
  card,
  productConfig,
  liveQrSvg,
  carriers,
  countries,
  selectedCarrier,
  title,
  subtitle,
  isDirty,
  dirtyNotice,
}: NfcOrderModalFormProps) {
  return (
    <form onSubmit={order.handleSubmit} className="space-y-4">
      <NfcOrderFormHeader
        title={title}
        subtitle={subtitle}
        isDirty={isDirty}
        dirtyNotice={dirtyNotice}
        error={order.error}
      />

      <NfcOrderProgressSteps step={order.step} />

      <NfcOrderStepContent
        step={order.step}
        card={card}
        productConfig={productConfig}
        liveQrSvg={liveQrSvg}
        quantity={order.quantity}
        setQuantity={order.setQuantity}
        couponCode={order.couponCode}
        setCouponCode={order.setCouponCode}
        onApplyCoupon={() => void order.applyCoupon()}
        quote={order.quote}
        quoteError={order.quoteError}
        isQuoting={order.isQuoting}
        recipientName={order.recipientName}
        setRecipientName={order.setRecipientName}
        phoneNumber={order.phoneNumber}
        setPhoneNumber={order.setPhoneNumber}
        country={order.country}
        setCountry={order.setCountry}
        city={order.city}
        setCity={order.setCity}
        district={order.district}
        setDistrict={order.setDistrict}
        streetAddress={order.streetAddress}
        setStreetAddress={order.setStreetAddress}
        postalCode={order.postalCode}
        setPostalCode={order.setPostalCode}
        carrier={order.carrier}
        setCarrier={order.setCarrier}
        carriers={carriers}
        countries={countries}
        selectedCarrier={selectedCarrier}
        orderNotes={order.orderNotes}
        setOrderNotes={order.setOrderNotes}
      />

      <NfcOrderModalFooter
        step={order.step}
        error={order.error}
        isLoading={order.isLoading}
        isQuoting={order.isQuoting}
        onBack={() => order.setStep(1)}
      />
    </form>
  );
}
