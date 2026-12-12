"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShoppingBag, Loader2, DollarSign, TrendingUp, Sparkles, Receipt, Search, AlertCircle, RefreshCw } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "../types/orders.types";
import { fetchCreatorOrdersHistory } from "../services/orders.client";
import { AbandonedRecoveryBanner } from "./AbandonedRecoveryBanner";
import { OrderReceiptModal } from "./OrderReceiptModal";

const PAGE_SIZE = 20;
const PAID_BADGE_SET = new Set(["PAID", "DELIVERED", "COMPLETED"]);

export function CreatorOrdersStudio() {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);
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
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="px-3 py-1 rounded-lg bg-error text-on-error text-xs font-bold cursor-pointer"
          >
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
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={t("store.searchOrdersPlaceholder")}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface"
          />
        </div>
        <select
          aria-label={t("store.statusAll", { count: orders.length })}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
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

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-on-surface-variant">
            {orders.length === 0 ? t("store.noOrdersYet") : t("store.noMatchingOrders")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-surface-container text-on-surface-variant border-b border-outline-variant/20">
                <tr>
                  <th className="p-3 font-bold">{t("store.colProduct")}</th>
                  <th className="p-3 font-bold">{t("store.colBuyer")}</th>
                  <th className="p-3 font-bold">{t("store.colAmount")}</th>
                  <th className="p-3 font-bold">{t("store.colNet")}</th>
                  <th className="p-3 font-bold">{t("store.colGateway")}</th>
                  <th className="p-3 font-bold">{t("store.colStatus")}</th>
                  <th className="p-3 font-bold">{t("store.colDate")}</th>
                  <th className="p-3 font-bold">{t("store.colReceipt")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15">
                {displayedOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-surface-container/40">
                    <td className="p-3 font-bold text-on-surface">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{ord.productTitle}</span>
                        {ord.isOrderBump && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[10px]">Order Bump</span>}
                        {ord.affiliateCode && <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono">Ref: {ord.affiliateCode}</span>}
                      </div>
                    </td>
                    <td className="p-3 text-on-surface-variant font-mono" dir="ltr">{ord.buyerEmail}</td>
                    <td className="p-3 font-mono font-bold text-on-surface">{ord.amount} {ord.currency}</td>
                    <td className="p-3 font-mono text-emerald-500 font-bold">{ord.creatorNetAmount} {ord.currency}</td>
                    <td className="p-3 font-mono text-on-surface-variant">{ord.gatewayCode || "-"} {ord.isSandbox ? t("store.sandboxTag") : ""}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${PAID_BADGE_SET.has(ord.status) ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"}`}>
                        {ord.status}
                      </span>
                    </td>
                    <td className="p-3 text-on-surface-variant font-mono">{new Date(ord.createdAt).toLocaleDateString(intlLocale)}</td>
                    <td className="p-3">
                      <button type="button" onClick={() => setReceiptOrderId(ord.id)} className="px-2 py-1 rounded-lg bg-primary/15 text-primary font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Receipt className="w-3 h-3" /><span>{t("store.invoiceBtn")}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredOrders.length > visibleCount && (
              <div className="p-3 border-t border-outline-variant/20 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="px-4 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-bold text-primary cursor-pointer"
                >
                  {t("store.showMore", { count: filteredOrders.length - visibleCount })}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <OrderReceiptModal orderId={receiptOrderId} onClose={() => setReceiptOrderId(null)} />
    </div>
  );
}
