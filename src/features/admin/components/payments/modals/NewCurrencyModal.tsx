"use client";

import React, { useState, useEffect, useId } from "react";
import { CreateCurrencyInput } from "../../../types/admin.types";
import { AppButton, useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { X, Plus, AlertCircle, Coins } from "lucide-react";

export interface NewCurrencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (input: CreateCurrencyInput) => Promise<boolean>;
  isSaving?: boolean;
}

export function NewCurrencyModal({
  isOpen, onClose, onAdd, isSaving = false,
}: NewCurrencyModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [code, setCode] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [symbol, setSymbol] = useState("");
  const [symbolEn, setSymbolEn] = useState("");
  const [decimals, setDecimals] = useState<number>(2);
  const [exchangeRateToUSD, setExchangeRateToUSD] = useState<number>(1.0);
  const [autoDetectCountries, setAutoDetectCountries] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isRateLocked, setIsRateLocked] = useState(false);
  const [isBaseCurrency, setIsBaseCurrency] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCode(""); setNameAr(""); setNameEn(""); setSymbol(""); setSymbolEn(""); setDecimals(2);
      setExchangeRateToUSD(1.0); setAutoDetectCountries(""); setIsActive(true); setIsRateLocked(false); setIsBaseCurrency(false); setStatusMessage(null);
    }
  }, [isOpen]);

  useEscapeKey(isOpen && !isSaving, onClose);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 2 || cleanCode.length > 5) {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrIso") });
      return;
    }
    if (!nameAr.trim() || !symbol.trim() || exchangeRateToUSD <= 0) {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrFields") });
      return;
    }

    const countries = autoDetectCountries.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
    const success = await onAdd({
      code: cleanCode,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || undefined,
      symbol: symbol.trim(),
      symbolEn: symbolEn.trim() || undefined,
      decimals,
      exchangeRateToUSD: Number(exchangeRateToUSD),
      isActive: isBaseCurrency ? true : isActive,
      isRateLocked,
      isBaseCurrency,
      autoDetectCountries: countries,
    });
    if (success) {
      setStatusMessage({ type: "success", text: t("admin.financials.currencies.newOk") });
      setTimeout(() => onClose(), 800);
    } else {
      setStatusMessage({ type: "error", text: t("admin.financials.currencies.newErrDup") });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose(); }}
    >
      <div className="relative w-full max-w-md rounded-3xl bg-surface-container-lowest border border-outline-variant/30 shadow-2xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto">
        <button onClick={onClose} type="button" aria-label={t("admin.shell.closeModal")} className="absolute top-5 end-5 p-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-outline-variant/20">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 id={titleId} className="text-lg font-black text-on-surface">{t("admin.financials.currencies.newTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.financials.currencies.newSubtitle")}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.newIsoLabel")}</label>
            <input type="text" placeholder={t("admin.financials.currencies.newIsoPlaceholder")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-sm focus:outline-none focus:border-primary uppercase" maxLength={5} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.colName")}</label>
              <input type="text" placeholder="ريال قطري" value={nameAr} onChange={(e) => setNameAr(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs focus:outline-none focus:border-primary" required />
            </div>
            <div>
              <label className="font-bold text-on-surface block mb-1">{t("admin.financials.plans.nameEnLabel")}</label>
              <input type="text" placeholder="Qatari Riyal" value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs focus:outline-none focus:border-primary" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.colSymbol")}</label>
              <input type="text" placeholder="ر.ق" value={symbol} onChange={(e) => setSymbol(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" required />
            </div>
            <div>
              <label className="font-bold text-on-surface block mb-1">Symbol (EN)</label>
              <input type="text" placeholder="QAR" value={symbolEn} onChange={(e) => setSymbolEn(e.target.value)} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="font-bold text-on-surface block mb-1">Decimals</label>
              <select value={decimals} onChange={(e) => setDecimals(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary">
                <option value={0}>0</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.newRateLabel")}</label>
            <input type="number" step="0.0001" min="0.0001" placeholder="3.64" value={exchangeRateToUSD} onChange={(e) => setExchangeRateToUSD(parseFloat(e.target.value) || 0)} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" required />
            <span className="text-[10px] text-on-surface-variant mt-1 block">{t("admin.financials.currencies.newRateHint")}</span>
          </div>

          <div>
            <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.countriesLabel")}</label>
            <input type="text" placeholder="QA, QA-DOH" value={autoDetectCountries} onChange={(e) => setAutoDetectCountries(e.target.value.toUpperCase())} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary uppercase" />
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 rounded text-primary focus:ring-primary" />
              <span className="font-bold text-on-surface text-xs">{t("admin.financials.currencies.enablePayLabel")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isBaseCurrency} onChange={(e) => setIsBaseCurrency(e.target.checked)} className="w-4 h-4 rounded text-primary focus:ring-primary" />
              <span className="font-bold text-on-surface text-xs">{t("admin.financials.currencies.setBaseTitle")}</span>
            </label>
          </div>

          {statusMessage && (
            <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${statusMessage.type === "success" ? "bg-primary/10 text-primary border border-primary/20" : "bg-error/10 text-error border border-error/20"}`}>
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="pt-2">
            <AppButton type="submit" variant="primary" className="w-full py-2.5 rounded-xl font-bold text-xs" disabled={isSaving}>
              <Plus className="w-4 h-4 me-1.5" />
              <span>{isSaving ? t("admin.financials.currencies.savingBtn") : t("admin.financials.currencies.submitAddBtn")}</span>
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  );
}
