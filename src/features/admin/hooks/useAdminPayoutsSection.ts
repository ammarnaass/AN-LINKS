"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  fetchAdminPayoutRequests,
  processAdminPayoutAction,
} from "../services/admin-ops.client";
import type { AdminPayoutRow, PendingPayoutAction } from "../types/admin-ops.types";

export type PendingPayoutModal = {
  payoutId: string;
  action: PendingPayoutAction;
} | null;

/** Manages admin creator payout requests loading, SARIE dispatch, and transfer/rejection actions. */
export function useAdminPayoutsSection() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const [requests, setRequests] = useState<AdminPayoutRow[]>([]);
  const [sarieEnabled, setSarieEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingModal, setPendingModal] = useState<PendingPayoutModal>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setActionError(null);
      const { ok, data: json } = await fetchAdminPayoutRequests();
      if (ok && json.success) {
        setRequests((json.requests || []) as AdminPayoutRow[]);
        setSarieEnabled(Boolean(json.sarieEnabled));
      } else {
        setActionError(json.error || tRef.current("admin.financials.invoices.payoutsLoadErr"));
      }
    } catch {
      setActionError(tRef.current("admin.nfc.networkError"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const requestAction = (payoutId: string, action: PendingPayoutAction) => {
    setActionError(null);
    if (action === "SARIE_DISPATCH" && !sarieEnabled) {
      setActionError(t("admin.financials.invoices.sarieProdBlocked"));
      return;
    }
    setPendingModal({ payoutId, action });
  };

  const confirmPayoutAction = async (inputValue?: string) => {
    if (!pendingModal) return;
    const { payoutId, action } = pendingModal;
    const transferReference =
      action === "TRANSFERRED"
        ? inputValue?.trim() || `MANUAL-${Date.now().toString().slice(-6)}`
        : undefined;
    const rejectionReason =
      action === "REJECT"
        ? inputValue?.trim() || t("admin.financials.invoices.rejectFallbackReason")
        : undefined;

    try {
      setBusyId(payoutId);
      const { ok, data: json } = await processAdminPayoutAction({
        payoutId,
        action,
        transferReference,
        rejectionReason,
      });
      if (!ok || !json.success) {
        setActionError(json.error || t("admin.financials.invoices.payoutUpdateErr"));
        return;
      }
      setPendingModal(null);
      await loadRequests();
    } catch {
      setActionError(t("admin.financials.invoices.payoutConnectErr"));
    } finally {
      setBusyId(null);
    }
  };

  return {
    requests,
    sarieEnabled,
    loading,
    busyId,
    pendingModal,
    setPendingModal,
    actionError,
    loadRequests,
    requestAction,
    confirmPayoutAction,
  };
}
