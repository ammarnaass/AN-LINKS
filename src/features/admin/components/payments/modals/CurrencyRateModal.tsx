"use client";

import React, { useState, useEffect } from "react";
import { AdminCurrencyItem, UpdateCurrencyInput } from "../../../types/admin.types";
import { AppButton, AppInput, useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { X, Coins, Save, Check, AlertCircle } from "lucide-react";

export interface CurrencyRateModalProps {
  isOpen: boolean;
  currency: AdminCurrencyItem | null;
  onClose: () => void;
  onSave: (code: string, input: UpdateCurrencyInput) => Promise<boolean>;
  isSaving?: boolean;
}

export function CurrencyRateModal({
  isOpen, currency, onClose, onSave, isSaving = false,
}: CurrencyRateModalProps) {
  const { t, locale, direction } = useTranslation();
  const [nameAr, setNameAr] = useState("");
  const [symbol, setSymbol] = useState("");
  const [exchangeRateToUSD, setExchangeRateToUSD] = useState<number>(1);
  const [autoDetectCountries, setAutoDetectCountries] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isBaseCurrency, setIsBaseCurrency] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (currency) {
      setNameAr(currency.nameAr || "");
      setSymbol(currency.symbol || "");
      setExchangeRateToUSD(currency.exchangeRateToUSD || 1);
      setAutoDetectCountries(currency.autoDetectCountries?.join(", ") || "");
      setIsActive(currency.isActive ?? true);
      setIsBaseCurrency(currency.isBaseCurrency ?? false);
      setStatusMessage(null);
    }
  }, [currency, isOpen]);

  useEscapeKey(isOpen && !isSaving, onClose);

  if (!isOpen || !currency) return null;

  const displayName = locale === "ar" ? currency.nameAr : currency.code;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    if (exchangeRateToUSD <= 0) {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.rateErrZero") });
      return;
    }
    const countriesArray = autoDetectCountries.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
    const success = await onSave(currency.code, {
      code: currency.code,
      nameAr: nameAr.trim() || undefined,
      symbol: symbol.trim() || undefined,
      exchangeRateToUSD: Number(exchangeRateToUSD),
      isActive,
      isBaseCurrency,
      autoDetectCountries: countriesArray,
    });
    if (success) {
      setStatusMessage({ type: "success", text: t("admin.financials.currencies.rateSaveOk") });
      setTimeout(() => onClose(), 1200);
    } else {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.rateSaveErr") });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="currency-rate-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose(); }}
    >
      <div className="bg-surface-container-low rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-outline-variant/30 space-y-5 animate-in fade-in zoom-in duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h3 id="currency-rate-modal-title" className="font-bold text-on-surface text-base">
                {t("admin.financials.currencies.rateModalTitle").replace("{name}", displayName)}
              </h3>
              <p className="text-xs text-on-surface-variant font-mono">{currency.code} ({currency.symbol})</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg hover:bg-surface-container transition-colors cursor-pointer" aria-label={t("admin.shell.closeModal")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMessage && (
          <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${statusMessage.type === "success" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-error/15 text-error border border-error/30"}`}>
            {statusMessage.type === "success" ? <Check className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <AppInput label={t("admin.financials.plans.nameArLabel")} value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
            <AppInput label={t("admin.financials.currencies.colSymbol")} value={symbol} onChange={(e) => setSymbol(e.target.value)} />
          </div>

          <div>
            <AppInput
              label={t("admin.financials.currencies.rateLabel")}
              type="number" step="0.0001" value={exchangeRateToUSD}
              onChange={(e) => setExchangeRateToUSD(Number(e.target.value))}
            />
            <span className="block text-[11px] text-on-surface-variant mt-1">{t("admin.financials.currencies.rateHint")}</span>
          </div>

          <div>
            <AppInput
              label={t("admin.financials.currencies.countriesLabel")} placeholder="SA, KSA"
              value={autoDetectCountries} onChange={(e) => setAutoDetectCountries(e.target.value)} dir="ltr"
            />
            <span className="block text-[11px] text-on-surface-variant mt-1">{t("admin.financials.currencies.countriesHint")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
              <span className="text-xs font-bold text-on-surface">{t("admin.financials.currencies.currencyStatusLabel")}</span>
              <button
                type="button" onClick={() => setIsActive(!isActive)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${isActive ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-surface-container-high text-on-surface-variant border border-outline-variant/30"}`}
              >
                {isActive ? t("admin.financials.currencies.active") : t("admin.financials.currencies.disabled")}
              </button>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
              <span className="text-xs font-bold text-on-surface">{t("admin.financials.currencies.baseCurrencyLabel")}</span>
              <button
                type="button" onClick={() => setIsBaseCurrency(!isBaseCurrency)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${isBaseCurrency ? "bg-primary/20 text-primary border border-primary/40" : "bg-surface-container-high text-on-surface-variant border border-outline-variant/30"}`}
              >
                {isBaseCurrency ? t("admin.financials.currencies.isBaseBtn") : t("admin.financials.currencies.setBaseBtn")}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
            <button type="button" onClick={onClose} disabled={isSaving} className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer">
              {t("common.cancel")}
            </button>
            <AppButton type="submit" variant="primary" size="sm" isLoading={isSaving} leftIcon={<Save className="w-4 h-4" />}>
              {t("admin.financials.currencies.saveRateBtn")}
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  );
}
