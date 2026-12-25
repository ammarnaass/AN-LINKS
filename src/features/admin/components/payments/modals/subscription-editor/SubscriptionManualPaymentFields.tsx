"use client";

import React from "react";
import { AppInput } from "@/shared/ui";

export interface SubscriptionManualPaymentFieldsProps {
  activeCurrencyCodes: string[];
  currency: string;
  onCurrencyChange: (currency: string) => void;
  amountPaid: number;
  onAmountPaidChange: (amount: number) => void;
  paymentRef: string;
  onPaymentRefChange: (ref: string) => void;
  isAr: boolean;
}

export function SubscriptionManualPaymentFields({
  activeCurrencyCodes,
  currency,
  onCurrencyChange,
  amountPaid,
  onAmountPaidChange,
  paymentRef,
  onPaymentRefChange,
  isAr,
}: SubscriptionManualPaymentFieldsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-xs font-semibold text-on-surface mb-1">{isAr ? "العملة" : "Currency"}</label>
        <select value={currency} onChange={(e) => onCurrencyChange(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs font-mono outline-none">
          {activeCurrencyCodes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <AppInput label={isAr ? "المبلغ المدفوع" : "Amount Paid"} type="number" step="0.01" min={0.01} value={amountPaid} onChange={(e) => onAmountPaidChange(Number(e.target.value))} />
      <AppInput label={isAr ? "مرجع التحويل" : "Reference ID"} placeholder="BANK-2026-..." value={paymentRef} onChange={(e) => onPaymentRefChange(e.target.value)} />
    </div>
  );
}
