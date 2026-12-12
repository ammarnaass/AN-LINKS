"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShoppingBag, Loader2, DollarSign, TrendingUp, Sparkles, Search, AlertCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "../types/orders.types";
import { fetchCreatorOrdersHistory } from "../services/orders.client";
import { AbandonedRecoveryBanner } from "./AbandonedRecoveryBanner";
import { OrderReceiptModal } from "./OrderReceiptModal";
import { CreatorOrdersTable } from "./CreatorOrdersTable";

const PAGE_SIZE = 20;

export function CreatorOrdersStudio() {
  const { t } = useTranslation();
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

  const displayedOrders = filteredOrders.slice(0, visibleCount);
  const displayCurrency = stats?.primaryCurrency || "SAR";

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center text-xs text-on-surface-variant gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span>{t("store.loadingOrders")}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-on-surface flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-primary" />
            <span>{t("store.ordersTitle")}</span>
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">{t("store.ordersSubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-semibold text-on-surface hover:bg-surface-container-high flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t("store.refresh")}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => void loadOrders()} className="px-3 py-1 rounded-lg bg-error text-on-error text-xs font-bold cursor-pointer">
            {t("store.retry")}
          </button>
        </div>
      )}

      {stats && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-emerald-500" /> {t("store.grossRevenue")}</span>
              <p className="text-xl font-black font-mono text-emerald-500">{stats.grossRevenue} {displayCurrency}</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-primary" /> {t("store.netRevenue")}</span>
              <p className="text-xl font-black font-mono text-primary">{stats.netRevenue} {displayCurrency}</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
              <span className="text-[11px] text-on-surface-variant">{t("store.aov")}</span>
              <p className="text-xl font-black font-mono text-on-surface">{stats.averageOrderValue} {displayCurrency}</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-amber-500" /> {t("store.bumpSales")}</span>
              <p className="text-xl font-black font-mono text-amber-500">{stats.bumpOrdersCount}</p>
            </div>
          </div>

          {stats.currencyTotals && stats.currencyTotals.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
              <span>{t("store.currencyBreakdown")}</span>
              {stats.currencyTotals.map((bucket) => (
                <span key={bucket.currency} className="px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant/30 font-mono font-semibold text-on-surface">
                  {bucket.net} {bucket.currency} ({t("store.ordersCountShort", { count: bucket.count })})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <AbandonedRecoveryBanner />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label={t("store.searchOrdersPlaceholder")}
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
            placeholder={t("store.searchOrdersPlaceholder")}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <select
          aria-label={t("store.statusAll", { count: orders.length })}
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setVisibleCount(PAGE_SIZE); }}
          className="px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs font-bold text-on-surface"
        >
          <option value="ALL">{t("store.statusAll", { count: orders.length })}</option>
          <option value="PAID">{t("store.statusPaid")}</option>
          <option value="COMPLETED">{t("store.statusCompleted")}</option>
          <option value="DELIVERED">{t("store.statusDelivered")}</option>
          <option value="PENDING">{t("store.statusPending")}</option>
          <option value="FAILED">{t("store.statusFailed")}</option>
        </select>
      </div>

      <CreatorOrdersTable
        totalOrdersCount={orders.length}
        filteredCount={filteredOrders.length}
        visibleCount={visibleCount}
        displayedOrders={displayedOrders}
        onShowMore={() => setVisibleCount((c) => c + PAGE_SIZE)}
        onSelectReceipt={(orderId) => setReceiptOrderId(orderId)}
      />

      <OrderReceiptModal orderId={receiptOrderId} onClose={() => setReceiptOrderId(null)} />
    </div>
  );
}
