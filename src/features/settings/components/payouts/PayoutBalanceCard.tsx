"use client";

import React from "react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { PublicCurrencyDTO, currencyDecimals } from "@/shared/lib/money";
import { PayoutBalanceDTO } from "../../types/settings-billing.types";

interface PayoutBalanceCardProps {
  balance: PayoutBalanceDTO | null;
  currencies?: PublicCurrencyDTO[];
  selectedCurrency?: string;
  onSelectCurrency?: (code: string) => void;
  onOpenWithdraw: () => void;
  hasVerifiedIban: boolean;
}

export function PayoutBalanceCard({
  balance,
  currencies = [],
  selectedCurrency,
  onSelectCurrency,
  onOpenWithdraw,
  hasVerifiedIban,
}: PayoutBalanceCardProps) {
  const { t, locale } = useTranslation();
  const available = balance?.availableBalance ?? 0;
  const pending = balance?.pendingWithdrawal ?? 0;
  const minWithdrawal = balance?.minWithdrawal ?? 50;
  const fallbackBase = currencies.find((c) => c.isBase)?.code || "USD";
  const code = (selectedCurrency || balance?.currency || fallbackBase).toUpperCase();
  const matchedSpec = currencies.find((c) => c.code === code);
  const decimals = matchedSpec?.decimals ?? currencyDecimals(code);
  const currencyLabel = code === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : (matchedSpec?.symbol || code);

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 flex flex-col justify-between w-full">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
            {t("settings.payoutsHeaderLabel")}
          </span>
          {currencies.length > 0 && onSelectCurrency && (
            <select
              value={code}
              onChange={(e) => onSelectCurrency(e.target.value)}
              aria-label="Payout display currency"
              className="px-2 py-1 rounded-lg bg-surface border border-outline-variant/30 text-[11px] font-mono font-bold text-on-surface"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          )}
        </div>

        {pending > 0 && (
          <span className="inline-block px-2 py-0.5 rounded-full bg-secondary/15 text-secondary text-[10px] font-bold">
            {t("settings.payoutPendingBadge", { amount: pending.toFixed(decimals), currency: currencyLabel })}
          </span>
        )}

        <span className="text-xs text-on-surface-variant block">{t("settings.payoutAvailableLabel")}</span>
        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-4xl font-extrabold text-primary font-mono">
            <bdi>
              {available.toLocaleString(toIntlLocale(locale), {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              })}
            </bdi>
          </span>
          <span className="text-lg text-on-surface font-semibold">{currencyLabel}</span>
        </div>
        {code !== "SAR" && (
          <p className="text-[10px] text-on-surface-variant">
            ≈ Indicative view ({code}) • SARIE Instant requires SAR
          </p>
        )}
      </div>

      <div className="space-y-2 pt-2">
        <button
          type="button"
          onClick={onOpenWithdraw}
          disabled={available < minWithdrawal || !hasVerifiedIban}
          className="w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-md hover:opacity-90 disabled:opacity-40 transition cursor-pointer"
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
