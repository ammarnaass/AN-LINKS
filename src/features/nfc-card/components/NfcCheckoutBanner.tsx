"use client";

import React from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { NfcCheckoutBannerState } from "../hooks/useNfcCheckoutReturn";

export function NfcCheckoutBanner({ banner }: { banner: NfcCheckoutBannerState | null }) {
  if (!banner) return null;
  const isSuccess = banner.type === "success";
  return (
    <div
      className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
        isSuccess
          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
          : "bg-error/10 border-error/30 text-error"
      }`}
    >
      {isSuccess ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{banner.text}</span>
    </div>
  );
}
