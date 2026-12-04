"use client";

import React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { AdminNfcOrderExpandedRow, AdminNfcOrderRow } from "./AdminNfcOrderExpandedRow";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];

export const STATUS_LABELS: Record<string, string> = {
  ALL: "الكل",
  PENDING_PAYMENT: "بانتظار الدفع",
  PAID_PENDING_PRINT: "مدفوع — للطباعة",
  PRINTED: "تمت الطباعة",
  IN_TRANSIT: "قيد الشحن",
  DELIVERED: "تم التسليم",
  CANCELLED: "ملغي",
};

interface AdminNfcOrdersTableProps {
  orders: AdminNfcOrderRow[];
  expandedId: string | null;
  updatingId: string | null;
  trackingDrafts: Record<string, string>;
  copiedKey: string | null;
  onToggleExpand: (id: string) => void;
  onPatchOrder: (id: string, payload: { status?: string; trackingNumber?: string }) => void;
  onDraftChange: (id: string, val: string) => void;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrdersTable({
  orders,
  expandedId,
  updatingId,
  trackingDrafts,
  copiedKey,
  onToggleExpand,
  onPatchOrder,
  onDraftChange,
  onCopy,
  onExportSnapshot,
}: AdminNfcOrdersTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
      <table className="w-full text-right text-xs">
        <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
          <tr>
            <th className="py-3 px-4 font-bold">المستفيد</th>
            <th className="py-3 px-4 font-bold">الوجهة والناقل</th>
            <th className="py-3 px-4 font-bold">رقم التتبع</th>
            <th className="py-3 px-4 font-bold">الإجمالي</th>
            <th className="py-3 px-4 font-bold">الحالة</th>
            <th className="py-3 px-4 font-bold">التفاصيل</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {orders.map((ord) => {
            const isExpanded = expandedId === ord.id;
            const draftTrack = trackingDrafts[ord.id] ?? ord.trackingNumber ?? "";

            return (
              <React.Fragment key={ord.id}>
                <tr className="hover:bg-surface-container/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-on-surface">{ord.recipientName}</p>
                      {ord.isSandbox && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                          تجريبي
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
                      aria-label={`حالة الطلب ${ord.id}`}
                      disabled={updatingId === ord.id}
                      value={ord.status}
                      onChange={(e) =>
                        onPatchOrder(ord.id, {
                          status: e.target.value,
                          trackingNumber: draftTrack.trim() || undefined,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-semibold text-on-surface"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st] || st}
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
                      <span>التنفيذ</span>
                    </button>
                  </td>
                </tr>

                {isExpanded && (
                  <AdminNfcOrderExpandedRow
                    order={ord}
                    draftTrack={draftTrack}
                    updatingId={updatingId}
                    copiedKey={copiedKey}
                    onDraftChange={(val) => onDraftChange(ord.id, val)}
                    onSaveTracking={() =>
                      onPatchOrder(ord.id, {
                        trackingNumber: draftTrack.trim(),
                        status: ord.status === "PRINTED" ? "IN_TRANSIT" : ord.status,
                      })
                    }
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
