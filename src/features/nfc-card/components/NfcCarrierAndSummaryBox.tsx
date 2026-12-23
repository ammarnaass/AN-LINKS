"use client";

import React from "react";
import { Truck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type {
  NfcCarrier,
  NfcCarrierOption,
  NfcOrderQuote,
  NfcShippingCountryOption,
} from "../types/nfc-orders.types";

export type CountryOption = Partial<NfcShippingCountryOption> & { code: string; labelAr: string };

export const DEFAULT_CARRIERS: NfcCarrierOption[] = [
  { code: "SMSA", nameAr: "سمسا إكسبريس (SMSA)", nameEn: "SMSA Express", nameFr: "SMSA Express", cost: 28, currency: "SAR", estimatedDays: "2-3 أيام عمل", trackingBaseUrl: "" },
  { code: "ARAMEX", nameAr: "أرامكس (Aramex)", nameEn: "Aramex Priority", nameFr: "Aramex Prioritaire", cost: 32, currency: "SAR", estimatedDays: "1-2 يوم عمل", trackingBaseUrl: "" },
  { code: "SPL", nameAr: "سبل - البريد السعودي", nameEn: "Saudi Post (SPL)", nameFr: "Poste Saoudienne (SPL)", cost: 18, currency: "SAR", estimatedDays: "3-5 أيام عمل", trackingBaseUrl: "" },
];

export const DEFAULT_COUNTRIES: NfcShippingCountryOption[] = [
  { code: "SA", labelAr: "المملكة العربية السعودية", labelEn: "Saudi Arabia", labelFr: "Arabie saoudite" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة", labelEn: "United Arab Emirates", labelFr: "Émirats arabes unis" },
  { code: "KW", labelAr: "دولة الكويت", labelEn: "Kuwait", labelFr: "Koweït" },
  { code: "BH", labelAr: "مملكة البحرين", labelEn: "Bahrain", labelFr: "Bahreïn" },
  { code: "QA", labelAr: "دولة قطر", labelEn: "Qatar", labelFr: "Qatar" },
  { code: "OM", labelAr: "سلطنة عُمان", labelEn: "Oman", labelFr: "Oman" },
];

export function NfcCarrierAndSummaryBox({
  carrier,
  setCarrier,
  carriers,
  countries = DEFAULT_COUNTRIES,
  selectedCarrier,
  country,
  quote,
}: {
  carrier: NfcCarrier;
  setCarrier: (v: NfcCarrier) => void;
  carriers: NfcCarrierOption[];
  countries?: CountryOption[];
  selectedCarrier: NfcCarrierOption;
  country: string;
  quote?: NfcOrderQuote | null;
}) {
  const { locale, t } = useTranslation();
  const { activeCurrency, formatPrice } = useUserCurrency();
  const referenceCurrency = quote?.referenceCurrency || selectedCarrier.currency || "SAR";
  const matchedCountry = countries.find((c) => c.code === country);
  const regionMultiplier =
    typeof matchedCountry?.shippingMultiplier === "number"
      ? matchedCountry.shippingMultiplier
      : country === "SA"
        ? 1
        : 1.65;
  const fmtTarget = (val: number, srcCurr = referenceCurrency) =>
    formatPrice(val, srcCurr, quote?.currency || activeCurrency.code);
  const fmtExact = (val: number, curr: string) => formatPrice(val, curr, curr);

  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const carrierName = (c: NfcCarrierOption) =>
    locale === "ar" ? c.nameAr : locale === "fr" ? (c.nameFr || c.nameEn) : c.nameEn;

  return (
    <>
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
          <Truck className="w-3.5 h-3.5 text-primary" />
          <span>{t("portals.nfcModal.carrierLabel")}</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {carriers.map((c) => {
            const daysKey = `portals.nfcModal.days.${c.code}`;
            const localizedEta =
              locale === "en" ? c.estimatedDaysEn : locale === "fr" ? c.estimatedDaysFr : c.estimatedDays;
            const daysLabel = localizedEta || (t(daysKey).startsWith("portals.") ? c.estimatedDays : t(daysKey));
            return (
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
                <div className="font-bold text-xs">{carrierName(c)}</div>
                <div className="text-[10px] mt-0.5 opacity-80">{daysLabel}</div>
                <div className="text-xs font-mono font-bold mt-1">
                  {fmtTarget(c.cost * regionMultiplier, c.currency || "SAR")}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {quote && (
        <div className="p-3 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5 text-xs">
          <div className="flex justify-between text-on-surface-variant">
            <span>
              {t("portals.nfcModal.cardPriceLabel")}
              {quote.quantity > 1 ? ` ×${quote.quantity}` : ""}
            </span>
            <span className="font-mono">{fmtExact(quote.subtotal, quote.currency)}</span>
          </div>
          {quote.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400 font-semibold">
              <span>{l("الخصم:", "Discount:", "Remise :")}</span>
              <span className="font-mono">-{fmtExact(quote.discountAmount, quote.currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-on-surface-variant">
            <span>{t("portals.nfcModal.shippingFeeLabel", { carrier: carrierName(selectedCarrier) })}</span>
            <span className="font-mono">{fmtExact(quote.shippingCost, quote.currency)}</span>
          </div>
          <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
            <span>{t("portals.nfcModal.totalLabel")}</span>
            <span className="font-mono text-primary text-sm">{fmtExact(quote.totalAmount, quote.currency)}</span>
          </div>
        </div>
      )}
    </>
  );
}
