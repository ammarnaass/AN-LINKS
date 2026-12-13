"use client";

import { useCallback, useEffect, useState } from "react";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { cancelNfcCardOrder, fetchNfcCardOrders } from "../services/nfc-card.client";

/** Fetch, refresh, and cancel pending NFC physical card orders. */
export function useNfcOrdersTracker(t: (key: string) => string) {
  const [orders, setOrders] = useState<NfcOrderDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(() => {
    setIsLoading(true);
    setError(null);
    fetchNfcCardOrders()
      .then(({ ok, data }) => {
        if (!ok || !data.success) {
          setError(data.error || t("nfcStudio.ordersLoadError"));
          return;
        }
        if (Array.isArray(data.orders)) {
          setOrders(data.orders as NfcOrderDTO[]);
        }
      })
      .catch(() => setError(t("nfcStudio.ordersLoadNetError")))
      .finally(() => setIsLoading(false));
  }, [t]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCancelPending = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      const { ok, data } = await cancelNfcCardOrder(orderId);
      if (ok && data.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: "CANCELLED" } : o))
        );
      } else {
        setError(data.error || t("nfcStudio.ordersCancelError"));
      }
    } catch {
      setError(t("nfcStudio.ordersCancelNetError"));
    } finally {
      setCancellingId(null);
    }
  };

  return { orders, isLoading, cancellingId, error, fetchOrders, handleCancelPending };
}
