"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { PublicCurrencyDTO } from "@/shared/lib/money";

interface PayoutWithdrawFormProps {
  amount: string;
  onAmountChange: (val: string) => void;
  isSarie: boolean;
  hasSaudiIban: boolean;
  targetCurr: string;
  currencyLabel: string;
  currencies: PublicCurrencyDTO[];
  decimals: number;
  minWithdrawal: number;
  available: number;
  isSubmitting: boolean;
  onSelectRail: (rail: "MANUAL" | "SARIE_INSTANT") => void;
  onSelectCurrency: (code: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PayoutWithdrawForm({
  amount,
  onAmountChange,
  isSarie,
  hasSaudiIban,
  targetCurr,
  currencyLabel,
  currencies,
  decimals,
  minWithdrawal,
  available,
  isSubmitting,
  onSelectRail,
  onSelectCurrency,
  onSubmit,
}: PayoutWithdrawFormProps) {
  const { t, locale } = useTranslation();

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          type="button"
          onClick={() => onSelectRail("MANUAL")}
          className={`p-2 rounded-xl border font-bold cursor-pointer ${!isSarie ? "bg-primary/15 border-primary text-on-surface" : "border-outline-variant/30 text-on-surface-variant"}`}
        >
          Manual Wire
        </button>
        <button
          type="button"
          disabled={!hasSaudiIban}
          onClick={() => onSelectRail("SARIE_INSTANT")}
          className={`p-2 rounded-xl border font-bold cursor-pointer disabled:opacity-40 ${isSarie ? "bg-primary/15 border-primary text-on-surface" : "border-outline-variant/30 text-on-surface-variant"}`}
        >
          SARIE (SAR)
        </button>
      </div>

      {!isSarie && currencies.length > 0 && (
        <select
          value={targetCurr}
          onChange={(e) => onSelectCurrency(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-surface border border-outline-variant/30 text-xs font-bold text-on-surface"
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {locale === "ar" ? c.nameAr : c.nameEn}
            </option>
          ))}
        </select>
      )}

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <label className="font-medium text-on-surface-variant">
            {t("settings.withdrawAmountLabel", { currency: currencyLabel })}
          </label>
          <button
            type="button"
            onClick={() => onAmountChange(String(available))}
            className="text-[11px] text-primary cursor-pointer hover:underline"
          >
            {t("settings.withdrawAllBalance", { amount: available.toFixed(decimals), currency: currencyLabel })}
          </button>
        </div>
        <input
          type="number"
          step={decimals === 3 ? "0.001" : decimals === 0 ? "1" : "0.01"}
          min={minWithdrawal}
          max={available}
          value={amount}
          onChange={(e) => onAmountChange(e.target.value)}
          placeholder={decimals === 3 ? "0.000" : "0.00"}
          className="w-full bg-surface-container-high px-4 py-2.5 rounded-xl border border-outline-variant/30 text-center font-mono text-xl font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
          required
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting || !amount || Number(amount) < minWithdrawal}
        className="w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
      >
        {isSubmitting ? t("settings.withdrawSubmitting") : t("settings.withdrawSubmitBtn")}
      </button>
    </form>
  );
}
