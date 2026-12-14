"use client";

import React from "react";
import { Banknote, Loader2, RefreshCw } from "lucide-react";
import { AppCard, ConfirmActionModal } from "@/shared/ui";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";
import { useAdminPayoutsSection } from "../../../../hooks/useAdminPayoutsSection";
import {
  AdminPayoutRowCard,
  buildPayoutActionModalProps,
} from "./AdminPayoutRowCard";

export function AdminPayoutsSection() {
  const { t } = useTranslation();
  const {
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
  } = useAdminPayoutsSection();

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
