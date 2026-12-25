"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { AdminNfcOrderTableRow } from "./AdminNfcOrderTableRow";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";

export { ORDER_STATUSES } from "./admin-nfc-orders.helper";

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
          {orders.map((ord) => (
            <AdminNfcOrderTableRow
              key={ord.id}
              ord={ord}
              expandedId={expandedId}
              updatingId={updatingId}
              trackingDrafts={trackingDrafts}
              trackingUrlDrafts={trackingUrlDrafts}
              copiedKey={copiedKey}
              onToggleExpand={onToggleExpand}
              onPatchOrder={onPatchOrder}
              onRefundOrder={onRefundOrder}
              onDraftChange={onDraftChange}
              onTrackingUrlChange={onTrackingUrlChange}
              onCopy={onCopy}
              onExportSnapshot={onExportSnapshot}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
