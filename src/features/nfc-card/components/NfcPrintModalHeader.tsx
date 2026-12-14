"use client";

import React from "react";
import { Printer, X } from "lucide-react";

interface NfcPrintModalHeaderProps {
  titleId: string;
  title: string;
  subtitle: string;
  closeLabel: string;
  onClose: () => void;
}

export function NfcPrintModalHeader({
  titleId,
  title,
  subtitle,
  closeLabel,
  onClose,
}: NfcPrintModalHeaderProps) {
  return (
    <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20 print:hidden">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
          <Printer className="w-5 h-5" />
        </div>
        <div>
          <h3 id={titleId} className="text-base sm:text-lg font-black text-on-surface">
            {title}
          </h3>
          <p className="text-xs text-on-surface-variant">{subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
