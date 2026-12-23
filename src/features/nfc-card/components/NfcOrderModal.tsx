"use client";

import React from "react";
import { X, Loader2, ArrowLeft, ArrowRight, AlertCircle } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import { NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";
import { useNfcOrderModal } from "../hooks/useNfcOrderModal";
import { NfcOrderSuccessView } from "./NfcOrderSuccessView";
import { NfcOrderFormHeader } from "./NfcOrderFormHeader";
import { NfcOrderStepReview } from "./NfcOrderStepReview";
import {
  CountryOption,
  DEFAULT_CARRIERS,
  DEFAULT_COUNTRIES,
  NfcOrderFormFields,
} from "./NfcOrderFormFields";

interface NfcOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  card?: NfcCardConfigDTO | null;
  liveQrSvg?: string;
  cardId?: string;
  productConfig?: NfcProductConfig | null;
  carrierOptions?: NfcCarrierOption[];
  shippingCountries?: CountryOption[];
  initialReorder?: NfcOrderDTO | null;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

export function NfcOrderModal({
  isOpen,
  onClose,
  card,
  liveQrSvg,
  cardId,
  productConfig,
  carrierOptions,
  shippingCountries,
  initialReorder,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: NfcOrderModalProps) {
  const { locale, direction, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const {
    step, setStep,
    quantity, setQuantity,
    couponCode, setCouponCode,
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
  } = useNfcOrderModal({
    isOpen,
    cardId: card?.id ?? cardId,
    cardMaterial: card?.material,
    productConfig,
    initialReorder,
    isDirty,
    onSaveBeforeOrder,
    onOrderSuccess,
  });

  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  const carriers = carrierOptions && carrierOptions.length > 0 ? carrierOptions : DEFAULT_CARRIERS;
  const countries = shippingCountries && shippingCountries.length > 0 ? shippingCountries : DEFAULT_COUNTRIES;
  const selectedCarrier = carriers.find((c) => c.code === carrier) || carriers[0];
  const modalTitle = productConfig
    ? l(productConfig.titleAr, productConfig.titleEn, productConfig.titleFr)
    : t("portals.nfcModal.title");
  const modalSubtitle = productConfig
    ? l(productConfig.subtitleAr, productConfig.subtitleEn, productConfig.subtitleFr)
    : t("portals.nfcModal.subtitle");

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
        className="bg-surface-container rounded-2xl max-w-lg w-full p-5 sm:p-6 pb-0 border border-outline-variant/30 shadow-2xl relative text-on-surface max-h-[92vh] overflow-y-auto"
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
          <div className="pb-6">
            <NfcOrderSuccessView order={successOrder} selectedCarrier={selectedCarrier} onClose={onClose} />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <NfcOrderFormHeader
              title={modalTitle}
              subtitle={modalSubtitle}
              isDirty={isDirty}
              dirtyNotice={t("portals.nfcModal.dirtyNotice")}
              error={error}
            />

            <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
              <div className={`py-1.5 px-3 rounded-lg text-center border ${step === 1 ? "border-primary bg-primary/15 text-primary" : "border-outline-variant/20 bg-surface-container-high text-on-surface-variant"}`}>
                1. {l("المواصفات والكمية", "Specs & Quantity", "Specs et quantité")}
              </div>
              <div className={`py-1.5 px-3 rounded-lg text-center border ${step === 2 ? "border-primary bg-primary/15 text-primary" : "border-outline-variant/20 bg-surface-container-high text-on-surface-variant"}`}>
                2. {l("الشحن والدفع", "Shipping & Payment", "Livraison et paiement")}
              </div>
            </div>

            {step === 1 ? (
              <NfcOrderStepReview
                card={card}
                productConfig={productConfig}
                liveQrSvg={liveQrSvg}
                quantity={quantity}
                setQuantity={setQuantity}
                couponCode={couponCode}
                setCouponCode={setCouponCode}
                onApplyCoupon={() => void applyCoupon()}
                quote={quote}
                quoteError={quoteError}
                isQuoting={isQuoting}
              />
            ) : (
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
            )}

            <div className="sticky bottom-0 -mx-5 sm:-mx-6 px-5 sm:px-6 py-4 bg-surface-container/95 backdrop-blur border-t border-outline-variant/20 space-y-2">
              {error && (
                <div className="p-2 rounded-lg bg-error/15 border border-error/30 text-error text-[11px] font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="flex gap-2">
                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl border border-outline-variant/30 bg-surface-container-high text-xs font-bold text-on-surface flex items-center gap-1 cursor-pointer"
                  >
                    {direction === "rtl" ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                    <span>{l("رجوع", "Back", "Retour")}</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isLoading || isQuoting}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isLoading || isQuoting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : step === 1 ? (
                    <span>{l("متابعة إلى بيانات الشحن", "Continue to Shipping", "Continuer vers la livraison")}</span>
                  ) : (
                    <span>{t("portals.nfcModal.submitBtn")}</span>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
