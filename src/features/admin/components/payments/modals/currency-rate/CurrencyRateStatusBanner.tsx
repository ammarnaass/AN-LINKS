"use client";

import React from "react";
import { Check, AlertCircle } from "lucide-react";
import type { CurrencyRateStatusMessage } from "../../../../types/currency-rate.types";

export function CurrencyRateStatusBanner({
  statusMessage,
}: {
  statusMessage: CurrencyRateStatusMessage;
}) {
  return (
    <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${statusMessage.type === "success" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-error/15 text-error border border-error/30"}`}>
      {statusMessage.type === "success" ? <Check className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
      <span>{statusMessage.text}</span>
    </div>
  );
}
