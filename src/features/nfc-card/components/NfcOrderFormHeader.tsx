"use client";

import React from "react";
import { CreditCard, AlertCircle } from "lucide-react";

interface NfcOrderFormHeaderProps {
  title: string;
  subtitle: string;
  isDirty: boolean;
  dirtyNotice: string;
  error: string | null;
}

export function NfcOrderFormHeader({
  title,
  subtitle,
  isDirty,
  dirtyNotice,
  error,
}: NfcOrderFormHeaderProps) {
  return (
    <>
      <div>
        <h3 id="nfc-order-modal-title" className="text-base font-bold flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-primary" />
          <span>{title}</span>
        </h3>
        <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>
      </div>

      {isDirty && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{dirtyNotice}</span>
        </div>
      )}

      {error && <div className="p-2.5 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}
    </>
  );
}
