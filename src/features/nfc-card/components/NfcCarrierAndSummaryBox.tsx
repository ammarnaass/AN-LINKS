"use client";

import React from "react";
import { Truck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcCarrier, NfcCarrierOption } from "../types/nfc-orders.types";

export interface CountryOption {
  code: string;
  labelAr: string;
  labelEn?: string;
}

export const DEFAULT_CARRIERS: NfcCarrierOption[] = [
  { code: "SMSA", nameAr: "سمسا إكسبريس (SMSA)", nameEn: "SMSA", cost: 28, currency: "SAR", estimatedDays: "2-3 أيام عمل", trackingBaseUrl: "" },
  { code: "ARAMEX", nameAr: "أرامكس (Aramex)", nameEn: "Aramex", cost: 32, currency: "SAR", estimatedDays: "1-2 يوم عمل", trackingBaseUrl: "" },
  { code: "SPL", nameAr: "سبل - البريد السعودي", nameEn: "SPL", cost: 18, currency: "SAR", estimatedDays: "3-5 أيام عمل", trackingBaseUrl: "" },
];

export const DEFAULT_COUNTRIES: CountryOption[] = [
  { code: "SA", labelAr: "المملكة العربية السعودية", labelEn: "Saudi Arabia" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة", labelEn: "United Arab Emirates" },
  { code: "KW", labelAr: "دولة الكويت", labelEn: "Kuwait" },
  { code: "BH", labelAr: "مملكة البحرين", labelEn: "Bahrain" },
  { code: "QA", labelAr: "دولة قطر", labelEn: "Qatar" },
  { code: "OM", labelAr: "سلطنة عُمان", labelEn: "Oman" },
];

export function NfcCarrierAndSummaryBox({
  carrier,
  setCarrier,
  carriers,
  selectedCarrier,
  cardPrice,
  total,
}: {
  carrier: NfcCarrier;
  setCarrier: (v: NfcCarrier) => void;
  carriers: NfcCarrierOption[];
  selectedCarrier: NfcCarrierOption;
  cardPrice: number;
  total: number;
}) {
  const { locale, t } = useTranslation();
  const { activeCurrency, formatPrice } = useUserCurrency();
  const referenceCurrency = selectedCarrier.currency || "SAR";
  const formatAmount = (val: number, srcCurr = referenceCurrency) =>
    formatPrice(val, srcCurr, activeCurrency.code);

  return (
    <>
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
          <Truck className="w-3.5 h-3.5 text-primary" />
          <span>{t("portals.nfcModal.carrierLabel")}</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {carriers.map((c) => {
            const daysKey = `portals.nfcModal.days.${c.code}`;
            const daysLabel = locale === "ar" ? c.estimatedDays : (t(daysKey).startsWith("portals.") ? c.estimatedDays : t(daysKey));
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
                <div className="font-bold text-xs">{locale === "ar" ? c.nameAr : c.nameEn}</div>
                <div className="text-[10px] mt-0.5 opacity-80">{daysLabel}</div>
                <div className="text-xs font-mono font-bold mt-1">{formatAmount(c.cost, c.currency || "SAR")}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-3 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5 text-xs">
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("portals.nfcModal.cardPriceLabel")}</span>
          <span className="font-mono">{formatAmount(cardPrice, "SAR")}</span>
        </div>
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("portals.nfcModal.shippingFeeLabel", { carrier: locale === "ar" ? selectedCarrier.nameAr : selectedCarrier.nameEn })}</span>
          <span className="font-mono">{formatAmount(selectedCarrier.cost, referenceCurrency)}</span>
        </div>
        <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
          <span>{t("portals.nfcModal.totalLabel")}</span>
          <span className="font-mono text-primary text-sm">{formatAmount(total, "SAR")}</span>
        </div>
      </div>
    </>
  );
}
