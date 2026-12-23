"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { NfcCarrier, NfcCarrierOption, NfcOrderQuote } from "../types/nfc-orders.types";
import {
  DEFAULT_CARRIERS,
  DEFAULT_COUNTRIES,
  NfcCarrierAndSummaryBox,
  type CountryOption,
} from "./NfcCarrierAndSummaryBox";

export { DEFAULT_CARRIERS, DEFAULT_COUNTRIES, type CountryOption };

interface NfcOrderFormFieldsProps {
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
  cardPrice?: number;
  total?: number;
  quote?: NfcOrderQuote | null;
}

const PHONE_PLACEHOLDERS: Record<string, string> = {
  SA: "+966 5X XXX XXXX",
  AE: "+971 5X XXX XXXX",
  KW: "+965 XXXX XXXX",
  BH: "+973 XXXX XXXX",
  QA: "+974 XXXX XXXX",
  OM: "+968 XXXX XXXX",
};

/** Shipping address, carrier selector, and price breakdown fields for NFC card ordering. */
export function NfcOrderFormFields({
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
  quote,
}: NfcOrderFormFieldsProps) {
  const { locale, t } = useTranslation();

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.recipientName")}</label>
          <input
            required
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder={t("portals.nfcModal.recipientPlaceholder")}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.phoneLabel")}</label>
          <input
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder={PHONE_PLACEHOLDERS[country] || "+966 5X XXX XXXX"}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.countryLabel")}</label>
          <select
            aria-label={t("portals.nfcModal.countryLabel")}
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          >
            {countries.map((c) => {
              const translated = t(`portals.nfcModal.countries.${c.code}`);
              const label = translated.startsWith("portals.")
                ? (locale === "ar" ? c.labelAr : locale === "fr" ? (c.labelFr || c.labelEn || c.labelAr) : (c.labelEn || c.labelAr))
                : translated;
              return (
                <option key={c.code} value={c.code}>
                  {label}
                </option>
              );
            })}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.cityLabel")}</label>
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t("portals.nfcModal.cityPlaceholder")}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.districtLabel")}</label>
          <input
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder={t("portals.nfcModal.districtPlaceholder")}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.streetLabel")}</label>
          <input
            required
            value={streetAddress}
            onChange={(e) => setStreetAddress(e.target.value)}
            placeholder={t("portals.nfcModal.streetPlaceholder")}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">{t("portals.nfcModal.postalLabel")}</label>
          <input
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder={t("portals.nfcModal.postalLabel")}
            dir="ltr"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
      </div>

      <NfcCarrierAndSummaryBox
        carrier={carrier}
        setCarrier={setCarrier}
        carriers={carriers}
        countries={countries}
        selectedCarrier={selectedCarrier}
        country={country}
        quote={quote}
      />
    </>
  );
}
