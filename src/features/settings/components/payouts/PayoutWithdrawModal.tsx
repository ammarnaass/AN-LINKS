"use client";

import React, { useId, useState } from "react";
import { X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { PublicCurrencyDTO, convertMoney, currencyDecimals } from "@/shared/lib/money";
import { PayoutProfileDTO, PayoutBalanceDTO } from "../../types/settings-billing.types";
import { PayoutWithdrawForm } from "./PayoutWithdrawForm";

interface PayoutWithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PayoutProfileDTO | null;
  balance: PayoutBalanceDTO | null;
  currencies?: PublicCurrencyDTO[];
  onConfirm: (
    amount: number,
    options?: { currency?: string; payoutRail?: "MANUAL" | "SARIE_INSTANT" }
  ) => Promise<void>;
}

export function PayoutWithdrawModal({
  isOpen,
  onClose,
  profile,
  balance,
  currencies = [],
  onConfirm,
}: PayoutWithdrawModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const fallbackCurr = (balance?.currency || currencies.find((c) => c.isBase)?.code || "USD").toUpperCase();
  const [amount, setAmount] = useState("");
  const [payoutRail, setPayoutRail] = useState<"MANUAL" | "SARIE_INSTANT">("MANUAL");
  const [withdrawCurrency, setWithdrawCurrency] = useState<string>(fallbackCurr);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setAmount("");
      setError(null);
      setWithdrawCurrency(fallbackCurr);
      setPayoutRail("MANUAL");
    }
  }, [isOpen, fallbackCurr]);

  useEscapeKey(isOpen && !isSubmitting, onClose);
  if (!isOpen) return null;

  const isSarie = payoutRail === "SARIE_INSTANT";
  const targetCurr = isSarie ? "SAR" : withdrawCurrency.toUpperCase();
  const decimals = currencyDecimals(targetCurr, currencies.find((c) => c.code === targetCurr)?.decimals);
  const rateMap = Object.fromEntries(currencies.map((c) => [c.code.toUpperCase(), c.rate]));
  const available =
    targetCurr === fallbackCurr
      ? (balance?.availableBalance ?? 0)
      : convertMoney({ amount: balance?.availableBalance ?? 0, fromCurrency: fallbackCurr, toCurrency: targetCurr, rates: rateMap });
  const minWithdrawal =
    targetCurr === "SAR"
      ? 50
      : convertMoney({ amount: 50, fromCurrency: "SAR", toCurrency: targetCurr, rates: rateMap });
  const currencyLabel = targetCurr === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : targetCurr;
  const hasSaudiIban = Boolean(profile?.iban?.toUpperCase().startsWith("SA"));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num < minWithdrawal) {
      setError(t("settings.withdrawMinError", { min: minWithdrawal, currency: currencyLabel }));
      return;
    }
    if (num > available) {
      setError(t("settings.withdrawMaxError"));
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(num, { currency: targetCurr, payoutRail });
      setAmount("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("settings.withdrawFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose()}
      className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
    >
      <div className="bg-surface-container rounded-2xl max-w-md w-full p-6 space-y-5 border border-outline-variant/30 shadow-2xl relative text-start">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
          <h3 id={titleId} className="text-base font-bold text-on-surface">
            {t("settings.withdrawTitle")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t("common.close")}
            className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

        <div className="p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 space-y-1.5 text-xs text-on-surface-variant">
          <div className="flex justify-between">
            <span>{t("settings.withdrawBankLabel")}</span>
            <span className="font-bold text-on-surface">{profile?.bankName}</span>
          </div>
          <div className="flex justify-between">
            <span>{t("settings.withdrawBeneficiaryLabel")}</span>
            <span className="font-bold text-on-surface">{profile?.beneficiaryName}</span>
          </div>
          <div className="flex justify-between">
            <span>{t("settings.withdrawIbanLabel")}</span>
            <span className="font-mono text-primary text-[11px]" dir="ltr">{profile?.iban}</span>
          </div>
        </div>

        <PayoutWithdrawForm
          amount={amount}
          onAmountChange={setAmount}
          isSarie={isSarie}
          hasSaudiIban={hasSaudiIban}
          targetCurr={targetCurr}
          currencyLabel={currencyLabel}
          currencies={currencies}
          decimals={decimals}
          minWithdrawal={minWithdrawal}
          available={available}
          isSubmitting={isSubmitting}
          onSelectRail={(rail) => {
            setPayoutRail(rail);
            if (rail === "SARIE_INSTANT") setWithdrawCurrency("SAR");
          }}
          onSelectCurrency={setWithdrawCurrency}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
