"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Send, Loader2, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { fetchAbandonedRecoveryCount, triggerAbandonedRecoveryBatch } from "../services/orders.client";

export function AbandonedRecoveryBanner() {
  const { t } = useTranslation();
  const [eligibleCount, setEligibleCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAbandonedRecoveryCount()
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data.success) {
          setErrorMsg(data.error || t("store.recoveryCheckError"));
          return;
        }
        setEligibleCount(Number(data.recoverableCount) || 0);
      })
      .catch(() => {
        if (active) setErrorMsg(t("store.recoveryCheckNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  async function handleRunRecovery() {
    setSending(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const { ok, data } = await triggerAbandonedRecoveryBatch();
      if (ok && data.success) {
        const sent = Number(data.sentCount) || 0;
        if (sent === 0) {
          setErrorMsg(t("store.recoveryNoneValid"));
        } else {
          setMessage(t("store.recoverySentSuccess", { count: sent }));
          setEligibleCount(0);
        }
      } else {
        setErrorMsg(data.error || t("store.recoverySendError"));
      }
    } catch {
      setErrorMsg(t("store.recoverySendNetworkError"));
    } finally {
      setSending(false);
    }
  }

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
