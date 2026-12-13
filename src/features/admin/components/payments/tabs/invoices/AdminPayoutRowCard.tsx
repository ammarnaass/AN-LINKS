"use client";

import React from "react";
import { CheckCircle2, XCircle, Zap } from "lucide-react";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";

export interface AdminPayoutRow {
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

export type PendingPayoutAction = "TRANSFERRED" | "REJECT" | "SARIE_DISPATCH";

/** Build localized modal title, description, input prompt, and variant for a pending payout action. */
export function buildPayoutActionModalProps(
  action: PendingPayoutAction,
  t: (key: string) => string
) {
  if (action === "SARIE_DISPATCH") {
    return {
      title: t("admin.financials.invoices.sarieConfirmTitle"),
      description: t("admin.financials.invoices.sarieConfirmDesc"),
      variant: "primary" as const,
    };
  }
  if (action === "TRANSFERRED") {
    return {
      title: t("admin.financials.invoices.manualPromptTitle"),
      inputLabel: t("admin.financials.invoices.manualPromptLabel"),
      defaultValue: `MANUAL-${Date.now().toString().slice(-6)}`,
      variant: "primary" as const,
    };
  }
  return {
    title: t("admin.financials.invoices.rejectPromptTitle"),
    inputLabel: t("admin.financials.invoices.rejectPromptLabel"),
    defaultValue: t("admin.financials.invoices.rejectDefaultReason"),
    variant: "danger" as const,
  };
}

interface AdminPayoutRowCardProps {
  row: AdminPayoutRow;
  sarieEnabled: boolean;
  busy: boolean;
  onRequestAction: (payoutId: string, action: PendingPayoutAction) => void;
}

export function AdminPayoutRowCard({
  row: r,
  sarieEnabled,
  busy,
  onRequestAction,
}: AdminPayoutRowCardProps) {
  const { t } = useTranslation();
  const canAct = r.status === "PENDING" || r.status === "APPROVED";
  const badge = r.status === "TRANSFERRED" ? "success" : r.status === "REJECTED" ? "error" : "warning";

  return (
    <div className="p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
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
            disabled={busy || !sarieEnabled}
            onClick={() => onRequestAction(r.id, "SARIE_DISPATCH")}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold inline-flex items-center gap-1 cursor-pointer shadow-sm text-[11px]"
            title={sarieEnabled ? t("admin.financials.invoices.sarieBtnActiveTitle") : t("admin.financials.invoices.sarieBtnDisabledTitle")}
          >
            <Zap className="w-3.5 h-3.5" />
            {sarieEnabled ? t("admin.financials.invoices.sarieBtnActive") : t("admin.financials.invoices.sarieBtnDisabled")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRequestAction(r.id, "TRANSFERRED")}
            className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {t("admin.financials.invoices.manualApproveBtn")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRequestAction(r.id, "REJECT")}
            className="px-2.5 py-1.5 rounded-lg bg-error/10 text-error hover:bg-error/20 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
          >
            <XCircle className="w-3.5 h-3.5" /> {t("admin.financials.invoices.rejectBtn")}
          </button>
        </div>
      )}
    </div>
  );
}
