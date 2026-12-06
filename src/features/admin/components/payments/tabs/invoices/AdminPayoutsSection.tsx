"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Banknote, CheckCircle2, XCircle, Loader2, RefreshCw, Zap } from "lucide-react";
import { AppCard, ConfirmActionModal } from "@/shared/ui";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";

interface AdminPayoutRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payoutRail?: string | null;
  sarieTxRef?: string | null;
  requestedAt: string;
  transferReference?: string | null;
  user?: {
    username: string;
    email: string;
    payoutProfile?: { bankName: string; iban: string; beneficiaryName: string } | null;
  } | null;
}

type PendingPayoutModal = {
  payoutId: string;
  action: "TRANSFERRED" | "REJECT" | "SARIE_DISPATCH";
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
      const res = await fetch("/api/admin/payouts");
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setRequests(json.requests || []);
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

  const requestAction = (payoutId: string, action: "TRANSFERRED" | "REJECT" | "SARIE_DISPATCH") => {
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
    let transferReference: string | undefined;
    let rejectionReason: string | undefined;

    if (action === "TRANSFERRED") {
      transferReference = inputValue?.trim() || `MANUAL-${Date.now().toString().slice(-6)}`;
    } else if (action === "REJECT") {
      rejectionReason = inputValue?.trim() || t("admin.financials.invoices.rejectFallbackReason");
    }

    try {
      setBusyId(payoutId);
      const res = await fetch("/api/admin/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payoutId, action, transferReference, rejectionReason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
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

  const modalProps = pendingModal
    ? pendingModal.action === "SARIE_DISPATCH"
      ? {
          title: t("admin.financials.invoices.sarieConfirmTitle"),
          description: t("admin.financials.invoices.sarieConfirmDesc"),
          variant: "primary" as const,
        }
      : pendingModal.action === "TRANSFERRED"
        ? {
            title: t("admin.financials.invoices.manualPromptTitle"),
            inputLabel: t("admin.financials.invoices.manualPromptLabel"),
            defaultValue: `MANUAL-${Date.now().toString().slice(-6)}`,
            variant: "primary" as const,
          }
        : {
            title: t("admin.financials.invoices.rejectPromptTitle"),
            inputLabel: t("admin.financials.invoices.rejectPromptLabel"),
            defaultValue: t("admin.financials.invoices.rejectDefaultReason"),
            variant: "danger" as const,
          }
    : null;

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
          {requests.map((r) => {
            const canAct = r.status === "PENDING" || r.status === "APPROVED";
            const badge = r.status === "TRANSFERRED" ? "success" : r.status === "REJECTED" ? "error" : "warning";
            return (
              <div key={r.id} className="p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-on-surface" dir="ltr">@{r.user?.username || "creator"}</span>
                    <span className="font-mono font-black text-primary">{r.amount} {r.currency}</span>
                    <AppBadge variant={badge} className="text-[10px]">{r.status}</AppBadge>
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    {r.user?.payoutProfile
                      ? `${r.user.payoutProfile.bankName} — ${r.user.payoutProfile.iban} (${r.user.payoutProfile.beneficiaryName})`
                      : t("admin.financials.invoices.noBankProfile")}
                  </div>
                </div>
                {canAct && (
                  <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                    <button
                      type="button"
                      disabled={busyId === r.id || !sarieEnabled}
                      onClick={() => requestAction(r.id, "SARIE_DISPATCH")}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold inline-flex items-center gap-1 cursor-pointer shadow-sm text-[11px]"
                      title={sarieEnabled ? t("admin.financials.invoices.sarieBtnActiveTitle") : t("admin.financials.invoices.sarieBtnDisabledTitle")}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {sarieEnabled ? t("admin.financials.invoices.sarieBtnActive") : t("admin.financials.invoices.sarieBtnDisabled")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => requestAction(r.id, "TRANSFERRED")}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> {t("admin.financials.invoices.manualApproveBtn")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => requestAction(r.id, "REJECT")}
                      className="px-2.5 py-1.5 rounded-lg bg-error/10 text-error hover:bg-error/20 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <XCircle className="w-3.5 h-3.5" /> {t("admin.financials.invoices.rejectBtn")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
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
