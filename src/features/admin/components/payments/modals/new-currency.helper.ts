import type { CreateCurrencyInput } from "../../../types/admin.types";

export interface NewCurrencyFormState {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  symbolEn: string;
  decimals: number;
  exchangeRateToUSD: number;
  autoDetectCountries: string;
  isActive: boolean;
  isRateLocked: boolean;
  isBaseCurrency: boolean;
}

export const INITIAL_NEW_CURRENCY_FORM: NewCurrencyFormState = {
  code: "",
  nameAr: "",
  nameEn: "",
  symbol: "",
  symbolEn: "",
  decimals: 2,
  exchangeRateToUSD: 1.0,
  autoDetectCountries: "",
  isActive: true,
  isRateLocked: false,
  isBaseCurrency: false,
};

export function validateNewCurrencyForm(form: NewCurrencyFormState): "iso" | "fields" | null {
  const cleanCode = form.code.trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 2 || cleanCode.length > 5) return "iso";
  if (!form.nameAr.trim() || !form.symbol.trim() || form.exchangeRateToUSD <= 0) return "fields";
  return null;
}

export function buildCreateCurrencyInput(form: NewCurrencyFormState): CreateCurrencyInput {
  const cleanCode = form.code.trim().toUpperCase();
  const countries = form.autoDetectCountries
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  return {
    code: cleanCode,
    nameAr: form.nameAr.trim(),
    nameEn: form.nameEn.trim() || undefined,
    symbol: form.symbol.trim(),
    symbolEn: form.symbolEn.trim() || undefined,
    decimals: form.decimals,
    exchangeRateToUSD: Number(form.exchangeRateToUSD),
    isActive: form.isBaseCurrency ? true : form.isActive,
    isRateLocked: form.isRateLocked,
    isBaseCurrency: form.isBaseCurrency,
    autoDetectCountries: countries,
  };
}
