"use client";

import React from "react";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";
import { AdminNfcOrderDeliveryPanel } from "./AdminNfcOrderDeliveryPanel";
import { AdminNfcOrderDesignPanel } from "./AdminNfcOrderDesignPanel";

interface AdminNfcOrderExpandedRowProps {
  order: AdminNfcOrderRow;
  draftTrack: string;
  draftTrackUrl: string;
  updatingId: string | null;
  copiedKey: string | null;
  onDraftChange: (value: string) => void;
  onTrackingUrlChange: (value: string) => void;
  onSaveTracking: () => void;
  onRefund: () => void;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrderExpandedRow({
  order, draftTrack, draftTrackUrl, updatingId, copiedKey, onDraftChange, onTrackingUrlChange, onSaveTracking, onRefund, onCopy, onExportSnapshot,
}: AdminNfcOrderExpandedRowProps) {
  const canRefund =
    order.status === "PAID_PENDING_PRINT" || order.status === "PRINTED" || order.status === "IN_TRANSIT";
  const effectiveProgrammedUrl = order.programmedUrl || order.designSnapshot?.nfcTapUrl || "";

  return (
    <tr className="bg-surface-container/30">
      <td colSpan={6} className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AdminNfcOrderDeliveryPanel
            order={order}
            draftTrack={draftTrack}
            draftTrackUrl={draftTrackUrl}
            updatingId={updatingId}
            onDraftChange={onDraftChange}
            onTrackingUrlChange={onTrackingUrlChange}
            onSaveTracking={onSaveTracking}
            onRefund={onRefund}
            canRefund={canRefund}
          />
          <AdminNfcOrderDesignPanel
            order={order}
            effectiveProgrammedUrl={effectiveProgrammedUrl}
            copiedKey={copiedKey}
            onCopy={onCopy}
            onExportSnapshot={onExportSnapshot}
          />
        </div>
      </td>
    </tr>
  );
}
