"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "../types/orders.types";
import { fetchCreatorOrdersHistory } from "../services/orders.client";

const PAGE_SIZE = 20;

/** Load, filter, and paginate creator digital order records and revenue summaries. */
export function useCreatorOrdersStudio(t: (key: string) => string) {
  const [orders, setOrders] = useState<CreatorOrderRowDTO[]>([]);
  const [stats, setStats] = useState<CreatorOrdersStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { ok, data } = await fetchCreatorOrdersHistory();
      if (!ok || !data.success) {
        setError(data.error || t("store.loadOrdersError"));
        return;
      }
      setOrders((data.orders || []) as CreatorOrderRowDTO[]);
      setStats((data.stats as CreatorOrdersStatsDTO) || null);
    } catch {
      setError(t("store.loadOrdersNetworkError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (statusFilter !== "ALL" && ord.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ord.productTitle.toLowerCase().includes(q) ||
        ord.buyerEmail.toLowerCase().includes(q) ||
        (ord.affiliateCode || "").toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  return {
    orders,
    stats,
    loading,
    error,
    receiptOrderId,
    setReceiptOrderId,
    searchQuery,
    setSearchQuery: (q: string) => {
      setSearchQuery(q);
      setVisibleCount(PAGE_SIZE);
    },
    statusFilter,
    setStatusFilter: (status: string) => {
      setStatusFilter(status);
      setVisibleCount(PAGE_SIZE);
    },
    visibleCount,
    showMore: () => setVisibleCount((c) => c + PAGE_SIZE),
    filteredOrders,
    displayedOrders: filteredOrders.slice(0, visibleCount),
    loadOrders,
  };
}
