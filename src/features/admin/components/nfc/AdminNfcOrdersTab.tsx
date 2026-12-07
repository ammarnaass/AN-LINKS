"use client";

import React, { useEffect, useState } from "react";
import { Package, RefreshCw, Loader2 } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import {
  exportNfcCardToHighResPng,
  exportNfcCardToSvg,
} from "@/features/nfc-card/utils/nfc-canvas-export.utils";
import { AdminNfcOrderRow, snapshotToCardDto } from "./AdminNfcOrderExpandedRow";
import { AdminNfcOrdersTable, ORDER_STATUSES } from "./AdminNfcOrdersTable";

export function AdminNfcOrdersTab() {
  const { t, locale, direction } = useTranslation();
  const [orders, setOrders] = useState<AdminNfcOrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminNfcOrderRow | null>(null);

  const loadOrders = (filter = statusFilter) => {
    setLoading(true);
    setError(null);
    const qs = filter && filter !== "ALL" ? `?status=${encodeURIComponent(filter)}` : "";
    fetch(`/api/admin/nfc-orders${qs}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.success) {
          setError(d?.error || t("admin.nfc.loadError"));
          return;
        }
        const rows: AdminNfcOrderRow[] = d.orders || [];
        setOrders(rows);
        setTrackingDrafts((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            if (next[row.id] === undefined) next[row.id] = row.trackingNumber || "";
          }
          return next;
        });
      })
      .catch(() => setError(t("admin.nfc.networkError")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handlePatchOrder = async (id: string, payload: { status?: string; trackingNumber?: string }) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/nfc-orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success || !d.order) {
        setError(d?.error || t("admin.nfc.updateError"));
        return;
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, status: d.order.status, trackingNumber: d.order.trackingNumber } : o
        )
      );
      if (d.order.trackingNumber) {
        setTrackingDrafts((prev) => ({ ...prev, [id]: d.order.trackingNumber }));
      }
    } catch {
      setError(t("admin.nfc.updateNetworkError"));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRefundOrder = async (reason?: string) => {
    if (!refundTarget) return;
    const id = refundTarget.id;
    setRefundTarget(null);
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/nfc-orders/${encodeURIComponent(id)}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success || !d.order) {
        setError(d?.error || t("admin.nfc.refundError"));
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: d.order.status } : o)));
    } catch {
      setError(t("admin.nfc.updateNetworkError"));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleExportSnapshot = async (
    order: AdminNfcOrderRow,
    side: "front" | "back",
    format: "png" | "svg"
  ) => {
    if (!order.designSnapshot) return;
    const cardDto = snapshotToCardDto(order.designSnapshot);
    const filename = `${order.username || "card"}-${order.id.slice(-6)}-${side}.${format}`;
    const res =
      format === "png"
        ? await exportNfcCardToHighResPng(cardDto, side, filename, { includeBleed: true, includeCropMarks: true })
        : await exportNfcCardToSvg(cardDto, side, filename, { includeBleed: true, includeCropMarks: true });
    if (!res.ok) {
      setError(res.error || t("admin.nfc.exportError"));
    }
  };

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-2.5">
          <Package className="w-5 h-5 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">{t("admin.nfc.title")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.nfc.subtitle")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadOrders(statusFilter)}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t("admin.shell.refresh")}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["ALL", ...ORDER_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === st
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:text-on-surface"
            }`}
          >
            {t(`admin.nfc.statuses.${st}`)}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center text-xs text-on-surface-variant gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>{t("admin.nfc.loading")}</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-center text-xs text-on-surface-variant">
          {t("admin.nfc.empty")}
        </div>
      ) : (
        <AdminNfcOrdersTable
          orders={orders}
          expandedId={expandedId}
          updatingId={updatingId}
          trackingDrafts={trackingDrafts}
          copiedKey={copiedKey}
          onToggleExpand={(id) => setExpandedId((prev) => (prev === id ? null : id))}
          onPatchOrder={(id, payload) => void handlePatchOrder(id, payload)}
          onRefundOrder={(ord) => setRefundTarget(ord)}
          onDraftChange={(id, val) => setTrackingDrafts((prev) => ({ ...prev, [id]: val }))}
          onCopy={handleCopy}
          onExportSnapshot={(o, side, fmt) => void handleExportSnapshot(o, side, fmt)}
        />
      )}

      <ConfirmActionModal
        isOpen={Boolean(refundTarget)}
        title={t("admin.nfc.refundTitle")}
        description={t("admin.nfc.refundDesc")}
        confirmLabel={t("admin.nfc.refundBtn")}
        variant="danger"
        inputLabel={t("admin.nfc.refundReasonLabel")}
        defaultValue={t("admin.nfc.refundDefaultReason")}
        isLoading={Boolean(refundTarget && updatingId === refundTarget.id)}
        onClose={() => setRefundTarget(null)}
        onConfirm={(val) => void handleRefundOrder(val)}
      />
    </div>
  );
}
