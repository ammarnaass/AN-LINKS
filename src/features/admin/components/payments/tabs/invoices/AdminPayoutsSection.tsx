"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Banknote, Loader2, RefreshCw } from "lucide-react";
import { AppCard, ConfirmActionModal } from "@/shared/ui";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";
import {
  fetchAdminPayoutRequests,
  processAdminPayoutAction,
} from "../../../../services/admin-ops.client";
import {
  AdminPayoutRowCard,
  buildPayoutActionModalProps,
  type AdminPayoutRow,
  type PendingPayoutAction,
} from "./AdminPayoutRowCard";

type PendingPayoutModal = {
  payoutId: string;
  action: PendingPayoutAction;
} | null;

export function AdminPayoutsSection() {
  const { t } = useTranslation();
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
        setActionError(json.error || t("admin.financials.invoices.payoutsLoadErr"));
      }
    } catch {
      setActionError(t("admin.nfc.networkError"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const modalProps = pendingModal ? buildPayoutActionModalProps(pendingModal.action, t) : null;

  return (
    <AppCard className="p-5 bg-surface-container-low border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Banknote className="w-5 h-5 text-primary" />
          <h3 className="text-sm font-black text-on-surface">{t("admin.financials.invoices.payoutsTitle")}</h3>
          <AppBadge variant={sarieEnabled ? "warning" : "neutral"} className="text-[10px]">
            {sarieEnabled ? t("admin.financials.invoices.sarieSandbox") : t("admin.financials.invoices.sarieProdDisabled")}
          </AppBadge>
        </div>
        <button
          type="button"
          onClick={loadRequests}
          className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
          title={t("admin.financials.invoices.payoutsRefreshTitle")}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {actionError && (
        <div className="p-2.5 rounded-xl bg-error/10 border border-error/25 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
      ) : requests.length === 0 ? (
        <p className="text-xs text-on-surface-variant text-center py-4">{t("admin.financials.invoices.payoutsEmpty")}</p>
      ) : (
        <div className="space-y-2.5">
          {requests.map((r) => (
            <AdminPayoutRowCard
              key={r.id}
              row={r}
              sarieEnabled={sarieEnabled}
              busy={busyId === r.id}
              onRequestAction={requestAction}
            />
          ))}
        </div>
      )}

      {modalProps && (
        <ConfirmActionModal
          isOpen={Boolean(pendingModal)}
          title={modalProps.title}
          description={modalProps.description}
          inputLabel={modalProps.inputLabel}
          defaultValue={modalProps.defaultValue}
          variant={modalProps.variant}
          isLoading={Boolean(pendingModal && busyId === pendingModal.payoutId)}
          onClose={() => setPendingModal(null)}
          onConfirm={confirmPayoutAction}
        />
      )}
    </AppCard>
  );
}
