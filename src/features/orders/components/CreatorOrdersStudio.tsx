"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBag, Loader2, DollarSign, TrendingUp, Sparkles, Receipt } from "lucide-react";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "../types/orders.types";
import { AbandonedRecoveryBanner } from "./AbandonedRecoveryBanner";
import { OrderReceiptModal } from "./OrderReceiptModal";

export function CreatorOrdersStudio() {
  const [orders, setOrders] = useState<CreatorOrderRowDTO[]>([]);
  const [stats, setStats] = useState<CreatorOrdersStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setOrders(d.orders || []);
          setStats(d.stats || null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center text-xs text-on-surface-variant gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span>جارٍ تحميل سجل المبيعات والطلبات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-on-surface flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-primary" />
          <span>المبيعات وطلبات المتجر الرقمي</span>
        </h2>
        <p className="text-xs text-on-surface-variant mt-1">
          متابعة حية لإيرادات المنتجات الرقمية، عروض السلة الإضافية، وإحالات الشركاء
        </p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-emerald-500" /> إجمالي الإيرادات الحية</span>
            <p className="text-xl font-black font-mono text-emerald-500">{stats.grossRevenue} SAR</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-primary" /> صافي أرباحك</span>
            <p className="text-xl font-black font-mono text-primary">{stats.netRevenue} SAR</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
            <span className="text-[11px] text-on-surface-variant">متوسط قيمة الطلب (AOV)</span>
            <p className="text-xl font-black font-mono text-on-surface">{stats.averageOrderValue} SAR</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-amber-500" /> مبيعات Order Bumps</span>
            <p className="text-xl font-black font-mono text-amber-500">{stats.bumpOrdersCount}</p>
          </div>
        </div>
      )}

      <AbandonedRecoveryBanner />

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-10 text-center text-xs text-on-surface-variant">
            لا توجد طلبات مسجلة في متجرك الرقمي حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-surface-container text-on-surface-variant border-b border-outline-variant/20">
                <tr>
                  <th className="p-3 font-bold">المنتج</th>
                  <th className="p-3 font-bold">المشتري</th>
                  <th className="p-3 font-bold">المبلغ</th>
                  <th className="p-3 font-bold">الصافي</th>
                  <th className="p-3 font-bold">البوابة</th>
                  <th className="p-3 font-bold">الحالة</th>
                  <th className="p-3 font-bold">التاريخ</th>
                  <th className="p-3 font-bold">الإيصال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15">
                {orders.map((ord) => (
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
                    <td className="p-3 font-mono text-on-surface-variant">{ord.gatewayCode || "-"} {ord.isSandbox ? "(تجريبي)" : ""}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ord.status === "PAID" ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"}`}>
                        {ord.status}
                      </span>
                    </td>
                    <td className="p-3 text-on-surface-variant font-mono">{new Date(ord.createdAt).toLocaleDateString("ar-SA")}</td>
                    <td className="p-3">
                      <button type="button" onClick={() => setReceiptOrderId(ord.id)} className="px-2 py-1 rounded-lg bg-primary/15 text-primary font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Receipt className="w-3 h-3" /><span>فاتورة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <OrderReceiptModal orderId={receiptOrderId} onClose={() => setReceiptOrderId(null)} />
    </div>
  );
}
