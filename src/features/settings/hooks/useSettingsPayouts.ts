"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { PublicCurrencyDTO } from "@/shared/lib/money";
import {
  fetchSettingsPayouts,
  requestPayoutWithdrawal,
  savePayoutIbanRequest,
} from "../services/settings-billing.client";
import type {
  AffiliateSummaryDTO,
  PayoutBalanceDTO,
  PayoutProfileDTO,
  PayoutRequestDTO,
} from "../types/settings-billing.types";

export function useSettingsPayouts() {
  const { t } = useTranslation();
  const { activeCurrency: globalCurrency, baseCurrency: globalBaseCurrency, setCurrency: persistGlobalCurrency } =
    useUserCurrency();
  const [profile, setProfile] = useState<PayoutProfileDTO | null>(null);
  const [balance, setBalance] = useState<PayoutBalanceDTO | null>(null);
  const [history, setHistory] = useState<PayoutRequestDTO[]>([]);
  const [affiliate, setAffiliate] = useState<AffiliateSummaryDTO | null>(null);
  const [currencies, setCurrencies] = useState<PublicCurrencyDTO[]>([]);
  const [baseCurrency, setBaseCurrency] = useState<string>(globalBaseCurrency.code || "USD");
  const [selectedCurrency, setSelectedCurrency] = useState<string>(globalCurrency.code || "USD");
  const [hasPassword, setHasPassword] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);

  const loadData = useCallback((currencyOverride?: string) => {
    setIsLoading(true);
    setStatusMessage(null);
    const targetCurr = currencyOverride || selectedCurrency;
    fetchSettingsPayouts(targetCurr)
      .then(({ ok, data: res }) => {
        if (!ok || !res?.success || !res.data) {
          throw new Error(res?.error || t("settings.payoutsLoadError"));
        }
        setProfile(res.data.profile);
        setBalance(res.data.balance);
        setHistory(res.data.history || []);
        setAffiliate(res.data.affiliate || null);
        setHasPassword(res.data.hasPassword !== false);
        if (res.data.baseCurrency) setBaseCurrency(res.data.baseCurrency);
        if (Array.isArray(res.data.currencies)) setCurrencies(res.data.currencies);
      })
      .catch((err: unknown) =>
        setStatusMessage({
          type: "error",
          text: err instanceof Error ? err.message : t("settings.payoutsLoadError"),
        })
      )
      .finally(() => setIsLoading(false));
  }, [t, selectedCurrency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const changeDisplayCurrency = (code: string) => {
    const clean = code.toUpperCase();
    setSelectedCurrency(clean);
    void persistGlobalCurrency(clean);
    loadData(clean);
  };

  const saveIban = async (iban: string, beneficiaryName: string, currentPassword?: string) => {
    setStatusMessage(null);
    const { ok, data } = await savePayoutIbanRequest(iban, beneficiaryName, currentPassword);
    if (!ok || !data.success || !data.data) {
      throw new Error(data.error || t("settings.ibanSaveError"));
    }
    setProfile(data.data);
    setStatusMessage({ type: "success", text: t("settings.ibanSaveSuccess") });
  };

  const withdraw = async (
    amount: number,
    options?: { currency?: string; payoutRail?: "MANUAL" | "SARIE_INSTANT" }
  ) => {
    setStatusMessage(null);
    const { ok, data } = await requestPayoutWithdrawal(amount, options);
    if (!ok || !data.success) {
      throw new Error(data.error || t("settings.withdrawFailed"));
    }
    setIsWithdrawModalOpen(false);
    setStatusMessage({ type: "success", text: t("settings.withdrawSuccess") });
    loadData(options?.currency || selectedCurrency);
  };

  return {
    profile,
    balance,
    history,
    affiliate,
    currencies,
    baseCurrency,
    selectedCurrency,
    changeDisplayCurrency,
    hasPassword,
    isLoading,
    statusMessage,
    saveIban,
    withdraw,
    isWithdrawModalOpen,
    setIsWithdrawModalOpen,
  };
}
