"use client";

import React from "react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { PayoutBalanceDTO } from "../../types/settings-billing.types";

interface PayoutBalanceCardProps {
  balance: PayoutBalanceDTO | null;
  onOpenWithdraw: () => void;
  hasVerifiedIban: boolean;
}

export function PayoutBalanceCard({
  balance,
  onOpenWithdraw,
  hasVerifiedIban,
}: PayoutBalanceCardProps) {
  const { t, locale } = useTranslation();
  const available = balance?.availableBalance ?? 0;
  const pending = balance?.pendingWithdrawal ?? 0;
  const minWithdrawal = balance?.minWithdrawal ?? 50;
  const currencyLabel = !balance?.currency || balance.currency === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : balance.currency;

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
            {t("settings.payoutsHeaderLabel")}
          </span>
          {pending > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-secondary/15 text-secondary text-[10px] font-bold">
              {t("settings.payoutPendingBadge", { amount: pending.toFixed(2), currency: currencyLabel })}
            </span>
          )}
        </div>

        <span className="text-xs text-on-surface-variant block">{t("settings.payoutAvailableLabel")}</span>
        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-4xl font-extrabold text-primary font-mono">
            {available.toLocaleString(toIntlLocale(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-lg text-on-surface font-semibold">{currencyLabel}</span>
        </div>
      </div>

      <div className="space-y-2 pt-2">
        <button
          type="button"
          onClick={onOpenWithdraw}
          disabled={available < minWithdrawal || !hasVerifiedIban}
          className="w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-md hover:opacity-90 disabled:opacity-40 transition"
        >
          {!hasVerifiedIban
            ? t("settings.payoutLinkIbanFirst")
            : available < minWithdrawal
              ? t("settings.payoutMinRequired", { min: minWithdrawal, currency: currencyLabel })
              : t("settings.payoutWithdrawBtn")}
        </button>
        <p className="text-[10px] text-center text-on-surface-variant">
          {t("settings.payoutTransferNote")}
        </p>
      </div>
    </div>
  );
}
