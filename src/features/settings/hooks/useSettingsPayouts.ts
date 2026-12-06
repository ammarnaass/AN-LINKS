"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "@/shared/i18n";

export interface PayoutProfileDTO {
  id?: string;
  bankName: string;
  bankCode: string;
  iban: string;
  beneficiaryName: string;
  isVerified: boolean;
}

export interface PayoutBalanceDTO {
  totalEarnings: number;
  totalWithdrawn: number;
  pendingWithdrawal: number;
  availableBalance: number;
  currency: string;
  minWithdrawal: number;
}

export interface PayoutRequestDTO {
  id: string;
  amount: number;
  currency: string;
  status: string;
  requestedAt: string;
  processedAt?: string | null;
}

export interface AffiliateSummaryDTO {
  referralCode: string;
  referralLink: string;
  totalReferrals: number;
  escrowBalance: number;
  clearedBalance: number;
  paidBalance: number;
  commissionRate: number;
}

export function useSettingsPayouts() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<PayoutProfileDTO | null>(null);
  const [balance, setBalance] = useState<PayoutBalanceDTO | null>(null);
  const [history, setHistory] = useState<PayoutRequestDTO[]>([]);
  const [affiliate, setAffiliate] = useState<AffiliateSummaryDTO | null>(null);
  const [hasPassword, setHasPassword] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setStatusMessage(null);
    fetch("/api/settings/payouts")
      .then(async (r) => {
        const res = await r.json().catch(() => null);
        if (!r.ok || !res?.success || !res.data) {
          throw new Error(res?.error || t("settings.payoutsLoadError"));
        }
        setProfile(res.data.profile);
        setBalance(res.data.balance);
        setHistory(res.data.history || []);
        setAffiliate(res.data.affiliate || null);
        setHasPassword(res.data.hasPassword !== false);
      })
      .catch((err: unknown) =>
        setStatusMessage({
          type: "error",
          text: err instanceof Error ? err.message : t("settings.payoutsLoadError"),
        })
      )
      .finally(() => setIsLoading(false));
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveIban = async (iban: string, beneficiaryName: string, currentPassword?: string) => {
    setStatusMessage(null);
    const res = await fetch("/api/settings/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update-iban", iban, beneficiaryName, currentPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || t("settings.ibanSaveError"));
    }
    setProfile(data.data);
    setStatusMessage({ type: "success", text: t("settings.ibanSaveSuccess") });
  };

  const withdraw = async (amount: number) => {
    setStatusMessage(null);
    const res = await fetch("/api/settings/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "withdraw", amount }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || t("settings.withdrawFailed"));
    }
    setIsWithdrawModalOpen(false);
    setStatusMessage({ type: "success", text: t("settings.withdrawSuccess") });
    loadData();
  };

  return {
    profile,
    balance,
    history,
    affiliate,
    hasPassword,
    isLoading,
    statusMessage,
    saveIban,
    withdraw,
    isWithdrawModalOpen,
    setIsWithdrawModalOpen,
  };
}
