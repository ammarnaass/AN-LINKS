"use client";

import React from "react";
import { Truck } from "lucide-react";
import { NfcCarrier, NfcCarrierOption } from "../types/nfc-orders.types";

export interface CountryOption {
  code: string;
  labelAr: string;
}

export const DEFAULT_CARRIERS: NfcCarrierOption[] = [
  { code: "SMSA", nameAr: "سمسا إكسبريس (SMSA)", nameEn: "SMSA", cost: 28, currency: "SAR", estimatedDays: "2-3 أيام عمل", trackingBaseUrl: "" },
  { code: "ARAMEX", nameAr: "أرامكس (Aramex)", nameEn: "Aramex", cost: 32, currency: "SAR", estimatedDays: "1-2 يوم عمل", trackingBaseUrl: "" },
  { code: "SPL", nameAr: "سبل - البريد السعودي", nameEn: "SPL", cost: 18, currency: "SAR", estimatedDays: "3-5 أيام عمل", trackingBaseUrl: "" },
];

export const DEFAULT_COUNTRIES: CountryOption[] = [
  { code: "SA", labelAr: "المملكة العربية السعودية" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة" },
  { code: "KW", labelAr: "دولة الكويت" },
  { code: "BH", labelAr: "مملكة البحرين" },
  { code: "QA", labelAr: "دولة قطر" },
  { code: "OM", labelAr: "سلطنة عُمان" },
];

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
  cardPrice: number;
  total: number;
}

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
  cardPrice,
  total,
}: NfcOrderFormFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">اسم المستلم</label>
          <input
            required
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="محمد العتيبي"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">رقم الجوال للتوصيل</label>
          <input
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="05XXXXXXXX"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">الدولة</label>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.labelAr}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">المدينة</label>
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="الرياض"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">الحي</label>
          <input
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="حي النرجس"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">العنوان الوطني / اسم الشارع ورقم المبنى</label>
          <input
            required
            value={streetAddress}
            onChange={(e) => setStreetAddress(e.target.value)}
            placeholder="شارع عثمان بن عفان - مبنى 42"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant">الرمز البريدي</label>
          <input
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder="12345"
            dir="ltr"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
          <Truck className="w-3.5 h-3.5 text-primary" />
          <span>شركة الشحن والتوصيل</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {carriers.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setCarrier(c.code)}
              className={`p-2.5 rounded-xl border text-start transition cursor-pointer ${
                carrier === c.code
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-outline-variant/30 bg-surface-container-high text-on-surface-variant"
              }`}
            >
              <div className="font-bold text-xs">{c.nameEn}</div>
              <div className="text-[10px] mt-0.5 opacity-80">{c.estimatedDays}</div>
              <div className="text-xs font-mono font-bold mt-1">{c.cost} ر.س</div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-3 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5 text-xs">
        <div className="flex justify-between text-on-surface-variant">
          <span>سعر طباعة البطاقة الذكية:</span>
          <span className="font-mono">{cardPrice} ر.س</span>
        </div>
        <div className="flex justify-between text-on-surface-variant">
          <span>رسوم الشحن والتوصيل ({selectedCarrier.nameEn}):</span>
          <span className="font-mono">{selectedCarrier.cost} ر.س</span>
        </div>
        <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
          <span>الإجمالي (البطاقة + الشحن):</span>
          <span className="font-mono text-primary text-sm">{total} ر.س</span>
        </div>
      </div>
    </>
  );
}
