"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { fetchAbandonedRecoveryCount, triggerAbandonedRecoveryBatch } from "../services/orders.client";

/** Fetches eligible abandoned orders count and triggers batch recovery emails. */
export function useAbandonedRecovery() {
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

  return { eligibleCount, loading, sending, message, errorMsg, handleRunRecovery };
}
