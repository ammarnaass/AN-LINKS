"use client";

import React from "react";
import { RotateCcw, Send, Loader2, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useAbandonedRecovery } from "../hooks/useAbandonedRecovery";

export function AbandonedRecoveryBanner() {
  const { t } = useTranslation();
  const { eligibleCount, loading, sending, message, errorMsg, handleRunRecovery } =
    useAbandonedRecovery();

  if (loading || (eligibleCount === 0 && !message && !errorMsg)) return null;

  return (
    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-xs">
        <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />
        {errorMsg ? (
          <span className="text-error font-bold">{errorMsg}</span>
        ) : message ? (
          <span className="text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {message}
          </span>
        ) : (
          <span className="text-on-surface font-semibold">
            {t("store.recoveryPendingBefore")} <strong>{eligibleCount}</strong> {t("store.recoveryPendingAfter")}
          </span>
        )}
      </div>
      {eligibleCount > 0 && (
        <button
          type="button"
          disabled={sending}
          onClick={() => void handleRunRecovery()}
          className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{t("store.recoverySendBtn")}</span>
        </button>
      )}
    </div>
  );
}
