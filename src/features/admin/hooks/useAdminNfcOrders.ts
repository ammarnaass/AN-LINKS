"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { exportNfcCardToHighResPng, exportNfcCardToSvg, fetchCorsImageBlob } from "@/features/nfc-card";
import type { AdminNfcOrderRow } from "../types/admin-ops.types";
import { snapshotToCardDto } from "../utils/nfc-snapshot.mapper";
import {
  fetchAdminNfcOrders,
  refundAdminNfcOrder,
  updateAdminNfcOrder,
} from "../services/admin-ops.client";

/** Manage admin NFC print/fulfillment orders list, status filtering, tracking drafts & refunds. */
export function useAdminNfcOrders(t: (key: string) => string) {
  const tRef = useRef(t);
  tRef.current = t;
  const [orders, setOrders] = useState<AdminNfcOrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [trackingUrlDrafts, setTrackingUrlDrafts] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminNfcOrderRow | null>(null);

  const loadOrders = useCallback((filter: string) => {
    setLoading(true);
    setError(null);
    fetchAdminNfcOrders(filter)
      .then(({ ok, data: d }) => {
        if (!ok || !d?.success) {
          setError(d?.error || tRef.current("admin.nfc.loadError"));
          return;
        }
        const rows = (d.orders || []) as AdminNfcOrderRow[];
        setOrders(rows);
        setTrackingDrafts((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            if (next[row.id] === undefined) next[row.id] = row.trackingNumber || "";
          }
          return next;
        });
        setTrackingUrlDrafts((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            if (next[row.id] === undefined) next[row.id] = row.trackingUrl || "";
          }
          return next;
        });
      })
      .catch(() => setError(tRef.current("admin.nfc.networkError")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders(statusFilter);
  }, [loadOrders, statusFilter]);

  const handlePatchOrder = async (
    id: string,
    payload: { status?: string; trackingNumber?: string; trackingUrl?: string }
  ) => {
    setUpdatingId(id);
    setError(null);
    try {
      const { ok, data: d } = await updateAdminNfcOrder(id, payload);
      if (!ok || !d?.success || !d.order) {
        setError(d?.error || t("admin.nfc.updateError"));
        return;
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                status: d.order!.status,
                trackingNumber: d.order!.trackingNumber ?? o.trackingNumber,
                trackingUrl: d.order!.trackingUrl ?? o.trackingUrl,
              }
            : o
        )
      );
      if (d.order.trackingNumber) setTrackingDrafts((prev) => ({ ...prev, [id]: d.order!.trackingNumber! }));
      if (d.order.trackingUrl) setTrackingUrlDrafts((prev) => ({ ...prev, [id]: d.order!.trackingUrl! }));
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
      const { ok, data: d } = await refundAdminNfcOrder(id, reason);
      if (!ok || !d?.success || !d.order) {
        setError(d?.error || t("admin.nfc.refundError"));
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: d.order!.status } : o)));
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

  const handleExportSnapshot = async (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => {
    if (!order.designSnapshot) return;
    const cardDto = snapshotToCardDto(order.designSnapshot);
    const filename = `${order.username || "card"}-${order.id.slice(-6)}-${side}.${format}`;
    const res =
      format === "png"
        ? await exportNfcCardToHighResPng(cardDto, side, filename, {
            includeBleed: true,
            includeCropMarks: true,
            fetchImageBlob: fetchCorsImageBlob,
          })
        : await exportNfcCardToSvg(cardDto, side, filename, {
            includeBleed: true,
            includeCropMarks: true,
            fetchImageBlob: fetchCorsImageBlob,
          });
    if (!res.ok) setError(res.error || t("admin.nfc.exportError"));
  };

  return {
    orders, statusFilter, setStatusFilter, loading, error, updatingId,
    expandedId, setExpandedId, trackingDrafts, setTrackingDrafts, trackingUrlDrafts, setTrackingUrlDrafts, copiedKey,
    refundTarget, setRefundTarget, loadOrders, handlePatchOrder, handleRefundOrder,
    handleCopy, handleExportSnapshot,
  };
}
