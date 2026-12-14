"use client";

import React, { useId, useState } from "react";
import { X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { PayoutProfileDTO, PayoutBalanceDTO } from "../../types/settings-billing.types";

interface PayoutWithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PayoutProfileDTO | null;
  balance: PayoutBalanceDTO | null;
  onConfirm: (amount: number) => Promise<void>;
}

export function PayoutWithdrawModal({
  isOpen,
  onClose,
  profile,
  balance,
  onConfirm,
}: PayoutWithdrawModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setAmount("");
      setError(null);
    }
  }, [isOpen]);

  useEscapeKey(isOpen && !isSubmitting, onClose);
  if (!isOpen) return null;

  const available = balance?.availableBalance ?? 0;
  const minWithdrawal = balance?.minWithdrawal ?? 50;
  const currency = balance?.currency || "SAR";
  const currencyLabel = currency === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : currency;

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
      await onConfirm(num);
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
            <span className="font-mono text-primary text-[11px]" dir="ltr">
              {profile?.iban}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label className="font-medium text-on-surface-variant">
                {t("settings.withdrawAmountLabel", { currency: currencyLabel })}
              </label>
              <button
                type="button"
                onClick={() => setAmount(String(available))}
                className="text-[11px] text-primary cursor-pointer hover:underline"
              >
                {t("settings.withdrawAllBalance", { amount: available.toFixed(2), currency: currencyLabel })}
              </button>
            </div>
            <input
              type="number"
              step="0.01"
              min={minWithdrawal}
              max={available}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface-container-high px-4 py-2.5 rounded-xl border border-outline-variant/30 text-center font-mono text-xl font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !amount || Number(amount) < minWithdrawal}
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:opacity-90 disabled:opacity-50 transition"
          >
            {isSubmitting ? t("settings.withdrawSubmitting") : t("settings.withdrawSubmitBtn")}
          </button>
        </form>
      </div>
    </div>
  );
}
