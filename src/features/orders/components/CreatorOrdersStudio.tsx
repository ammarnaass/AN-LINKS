"use client";

import React from "react";
import { ShoppingBag, Loader2, Search, AlertCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AbandonedRecoveryBanner } from "./AbandonedRecoveryBanner";
import { OrderReceiptModal } from "./OrderReceiptModal";
import { CreatorOrdersTable } from "./CreatorOrdersTable";
import { CreatorOrdersStatsGrid } from "./CreatorOrdersStatsGrid";
import { useCreatorOrdersStudio } from "../hooks/useCreatorOrdersStudio";

export function CreatorOrdersStudio() {
  const { t } = useTranslation();
  const {
    orders,
    stats,
    loading,
    error,
    receiptOrderId,
    setReceiptOrderId,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    visibleCount,
    showMore,
    filteredOrders,
    displayedOrders,
    loadOrders,
  } = useCreatorOrdersStudio(t);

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

      {stats && <CreatorOrdersStatsGrid stats={stats} t={t} />}

      <AbandonedRecoveryBanner />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label={t("store.searchOrdersPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("store.searchOrdersPlaceholder")}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <select
          aria-label={t("store.statusAll", { count: orders.length })}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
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
        onShowMore={showMore}
        onSelectReceipt={(orderId) => setReceiptOrderId(orderId)}
      />

      <OrderReceiptModal orderId={receiptOrderId} onClose={() => setReceiptOrderId(null)} />
    </div>
  );
}
