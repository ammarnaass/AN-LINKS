"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface CouponDiscountData {
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  currency: string;
  maxUses: string;
  maxUsesPerUser: number;
  validFrom: string;
  validUntil: string;
}

export const INITIAL_COUPON_DISCOUNT: CouponDiscountData = {
  discountType: "PERCENTAGE",
  discountValue: 10,
  currency: "USD",
  maxUses: "",
  maxUsesPerUser: 1,
  validFrom: new Date().toISOString().split("T")[0],
  validUntil: "",
};

export interface CouponDiscountFieldsProps {
  data: CouponDiscountData;
  currencyCodes?: string[];
  onChange: <K extends keyof CouponDiscountData>(key: K, value: CouponDiscountData[K]) => void;
}

export function CouponDiscountFields({
  data,
  currencyCodes = ["USD", "SAR", "AED", "KWD", "EGP", "EUR"],
  onChange,
}: CouponDiscountFieldsProps) {
  const { t, locale } = useTranslation();

  return (
    <>
      <div className={`grid gap-3 ${data.discountType === "FIXED_AMOUNT" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"}`}>
        <div>
          <label className="block text-xs font-semibold text-on-surface mb-1">{t("admin.financials.coupons.typeLabel")}</label>
          <select
            value={data.discountType}
            onChange={(e) => onChange("discountType", e.target.value as "PERCENTAGE" | "FIXED_AMOUNT")}
            className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-sm outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="PERCENTAGE">{t("admin.financials.coupons.typePct")}</option>
            <option value="FIXED_AMOUNT">{t("admin.financials.coupons.typeFixed")}</option>
          </select>
        </div>
        <AppInput
          label={data.discountType === "PERCENTAGE" ? t("admin.financials.coupons.pctValLabel") : t("admin.financials.coupons.fixedValLabel")}
          type="number"
          step="0.01"
          value={data.discountValue}
          onChange={(e) => onChange("discountValue", Number(e.target.value))}
        />
        {data.discountType === "FIXED_AMOUNT" && (
          <div>
            <label className="block text-xs font-semibold text-on-surface mb-1">
              {locale === "ar" ? "العملة" : "Currency"}
            </label>
            <select
              value={data.currency}
              onChange={(e) => onChange("currency", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-sm font-mono outline-none focus:ring-1 focus:ring-primary"
            >
              {currencyCodes.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <AppInput
          label={t("admin.financials.coupons.maxUsesLabel")}
          type="number"
          placeholder={t("admin.financials.coupons.maxUsesPlaceholder")}
          value={data.maxUses}
          onChange={(e) => onChange("maxUses", e.target.value)}
        />
        <AppInput
          label={t("admin.financials.coupons.maxPerUserLabel")}
          type="number"
          value={data.maxUsesPerUser}
          onChange={(e) => onChange("maxUsesPerUser", Number(e.target.value))}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <AppInput label={t("admin.financials.coupons.validFromLabel")} type="date" value={data.validFrom} onChange={(e) => onChange("validFrom", e.target.value)} />
        <AppInput label={t("admin.financials.coupons.validUntilLabel")} type="date" value={data.validUntil} onChange={(e) => onChange("validUntil", e.target.value)} />
      </div>
    </>
  );
}

export default CouponDiscountFields;
