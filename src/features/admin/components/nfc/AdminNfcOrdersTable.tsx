"use client";

import React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AdminNfcOrderExpandedRow } from "./AdminNfcOrderExpandedRow";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REFUND_PENDING",
  "REFUNDED",
];

function isOptionAllowed(currentStatus: string, targetStatus: string): boolean {
  if (targetStatus === currentStatus) return true;
  if (currentStatus === "PENDING_PAYMENT") return targetStatus === "CANCELLED";
  if (currentStatus === "PAID_PENDING_PRINT") return targetStatus === "PRINTED";
  if (currentStatus === "PRINTED") return targetStatus === "IN_TRANSIT";
  if (currentStatus === "IN_TRANSIT") return targetStatus === "DELIVERED";
  return false;
}

interface AdminNfcOrdersTableProps {
  orders: AdminNfcOrderRow[];
  expandedId: string | null;
  updatingId: string | null;
  trackingDrafts: Record<string, string>;
  trackingUrlDrafts: Record<string, string>;
  copiedKey: string | null;
  onToggleExpand: (id: string) => void;
  onPatchOrder: (id: string, payload: { status?: string; trackingNumber?: string; trackingUrl?: string }) => void;
  onRefundOrder: (order: AdminNfcOrderRow) => void;
  onDraftChange: (id: string, val: string) => void;
  onTrackingUrlChange: (id: string, val: string) => void;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrdersTable({
  orders, expandedId, updatingId, trackingDrafts, trackingUrlDrafts, copiedKey,
  onToggleExpand, onPatchOrder, onRefundOrder, onDraftChange, onTrackingUrlChange, onCopy, onExportSnapshot,
}: AdminNfcOrdersTableProps) {
  const { t } = useTranslation();

  return (
    <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
      <table className="w-full text-start text-xs">
        <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
          <tr>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colRecipient")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colDestination")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colTracking")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colTotal")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colStatus")}</th>
            <th className="py-3 px-4 font-bold">{t("admin.nfc.colDetails")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {orders.map((ord) => {
            const isExpanded = expandedId === ord.id;
            const draftTrack = trackingDrafts[ord.id] ?? ord.trackingNumber ?? "";
            const draftTrackUrl = trackingUrlDrafts[ord.id] ?? ord.trackingUrl ?? "";
            const terminalStatus =
              ord.status === "DELIVERED" || ord.status === "CANCELLED" || ord.status === "REFUNDED" || ord.status === "REFUND_PENDING";

            return (
              <React.Fragment key={ord.id}>
                <tr className="hover:bg-surface-container/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-on-surface">{ord.recipientName}</p>
                      {(ord.quantity ?? 1) > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono font-bold">
                          ×{ord.quantity}
                        </span>
                      )}
                      {ord.isSandbox && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                          {t("admin.nfc.sandboxBadge")}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-on-surface-variant font-mono" dir="ltr">
                      @{ord.username || ord.userEmail}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-on-surface-variant">
                    {ord.country} · {ord.city} · <span className="font-mono">{ord.carrier}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]" dir="ltr">
                    {ord.trackingNumber || "—"}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                    {ord.amountTotal.toFixed(2)} {ord.currency}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={t("admin.nfc.orderStatusAria").replace("{id}", ord.id)}
                      disabled={updatingId === ord.id || terminalStatus}
                      value={ord.status}
                      onChange={(e) =>
                        onPatchOrder(ord.id, {
                          status: e.target.value,
                          trackingNumber: draftTrack.trim() || undefined,
                          trackingUrl: draftTrackUrl.trim() || undefined,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-semibold text-on-surface disabled:opacity-60"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st} disabled={!isOptionAllowed(ord.status, st)}>
                          {t(`admin.nfc.statuses.${st}`)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onToggleExpand(ord.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/25 text-[11px] font-bold text-on-surface hover:border-primary/40 cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{t("admin.nfc.executeBtn")}</span>
                    </button>
                  </td>
                </tr>

                {isExpanded && (
                  <AdminNfcOrderExpandedRow
                    order={ord}
                    draftTrack={draftTrack}
                    draftTrackUrl={draftTrackUrl}
                    updatingId={updatingId}
                    copiedKey={copiedKey}
                    onDraftChange={(val) => onDraftChange(ord.id, val)}
                    onTrackingUrlChange={(val) => onTrackingUrlChange(ord.id, val)}
                    onSaveTracking={() =>
                      onPatchOrder(ord.id, {
                        trackingNumber: draftTrack.trim(),
                        trackingUrl: draftTrackUrl.trim() || undefined,
                        status: ord.status === "PRINTED" ? "IN_TRANSIT" : ord.status,
                      })
                    }
                    onRefund={() => onRefundOrder(ord)}
                    onCopy={onCopy}
                    onExportSnapshot={onExportSnapshot}
                  />
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
