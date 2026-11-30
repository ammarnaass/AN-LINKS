"use client";

import React, { useEffect, useState } from "react";
import { Package, RefreshCw, Loader2 } from "lucide-react";

interface AdminNfcOrderRow {
  id: string;
  username: string;
  userEmail: string;
  recipientName: string;
  city: string;
  carrier: string;
  status: string;
  trackingNumber: string | null;
  amountTotal: number;
  currency: string;
  createdAt: string;
}

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];

export function AdminNfcOrdersTab() {
  const [orders, setOrders] = useState<AdminNfcOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = () => {
    setLoading(true);
    setError(null);
    fetch("/api/admin/nfc-orders")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.success) {
          setError(d?.error || "تعذر تحميل طلبات بطاقات NFC");
          return;
        }
        setOrders(d.orders || []);
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleStatusChange = async (id: string, nextStatus: string) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/nfc-orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success || !d.order) {
        setError(d?.error || "تعذر تحديث حالة الطلب");
        return;
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, status: d.order.status, trackingNumber: d.order.trackingNumber } : o
        )
      );
    } catch {
      setError("خطأ في الاتصال بالخادم أثناء تحديث الطلب");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4 font-cairo" dir="rtl">
      <div className="flex items-center justify-between p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-2.5">
          <Package className="w-5 h-5 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">إدارة طلبات بطاقات NFC الفيزيائية</h3>
            <p className="text-xs text-on-surface-variant">متابعة الطباعة والتجهيز والشحن وإصدار أرقام التتبع</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center text-xs text-on-surface-variant gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>جارٍ تحميل طلبات NFC...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-center text-xs text-on-surface-variant">
          لا توجد طلبات بطاقات NFC مسجلة بعد.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
          <table className="w-full text-right text-xs">
            <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
              <tr>
                <th className="py-3 px-4 font-bold">المستفيد</th>
                <th className="py-3 px-4 font-bold">المدينة والناقل</th>
                <th className="py-3 px-4 font-bold">رقم التتبع</th>
                <th className="py-3 px-4 font-bold">الإجمالي</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-surface-container/40">
                  <td className="py-3 px-4">
                    <p className="font-bold text-on-surface">{ord.recipientName}</p>
                    <p className="text-[11px] text-on-surface-variant font-mono" dir="ltr">@{ord.username || ord.userEmail}</p>
                  </td>
                  <td className="py-3 px-4 text-on-surface-variant">
                    {ord.city} · <span className="font-mono">{ord.carrier}</span>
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
                      onChange={(e) => void handleStatusChange(ord.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-semibold text-on-surface"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
