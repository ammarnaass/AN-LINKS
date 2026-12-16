"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { CurrencyConverterWidget } from "@/shared/ui";
import { useSettingsPayouts } from "../hooks/useSettingsPayouts";
import { PayoutBalanceCard } from "./payouts/PayoutBalanceCard";
import { PayoutIbanForm } from "./payouts/PayoutIbanForm";
import { PayoutWithdrawModal } from "./payouts/PayoutWithdrawModal";
import { PayoutHistoryTable } from "./payouts/PayoutHistoryTable";
import { AffiliateReferralCard } from "./payouts/AffiliateReferralCard";

export function PayoutsTab() {
  const { t } = useTranslation();
  const {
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
  } = useSettingsPayouts();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 text-on-surface-variant text-sm">
        {t("settings.loadingPayouts")}
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {statusMessage && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            statusMessage.type === "success"
              ? "bg-primary/10 text-primary border border-primary/20"
              : "bg-error/10 text-error border border-error/20"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 flex">
          <PayoutBalanceCard
            balance={balance}
            currencies={currencies}
            selectedCurrency={selectedCurrency}
            onSelectCurrency={changeDisplayCurrency}
            onOpenWithdraw={() => setIsWithdrawModalOpen(true)}
            hasVerifiedIban={Boolean(profile?.isVerified)}
          />
        </div>
        <div className="lg:col-span-8 flex">
          <PayoutIbanForm profile={profile} hasPassword={hasPassword} onSave={saveIban} />
        </div>
      </div>

      {currencies.length > 0 && (
        <CurrencyConverterWidget
          currencies={currencies}
          officialCurrency={baseCurrency}
          initialFromCurrency={selectedCurrency}
          initialAmount={balance?.availableBalance && balance.availableBalance > 0 ? balance.availableBalance : 100}
          compact
        />
      )}

      <AffiliateReferralCard affiliate={affiliate} />

      <PayoutHistoryTable history={history} />

      <PayoutWithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        profile={profile}
        balance={balance}
        currencies={currencies}
        onConfirm={withdraw}
      />
    </section>
  );
}
