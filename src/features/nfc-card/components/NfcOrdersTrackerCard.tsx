"use client";

import React, { useState, useEffect } from "react";
import { Package, Truck, ExternalLink, RotateCw, XCircle } from "lucide-react";
import { NfcOrderDTO } from "../types/nfc-orders.types";

const STATUS_MAP: Record<string, { label: string; color: string; step: number }> = {
  PENDING_PAYMENT: { label: "بانتظار الدفع", color: "text-amber-400 bg-amber-400/10 border-amber-400/20", step: 1 },
  PAID_PENDING_PRINT: { label: "مدفوع - جاري الطباعة", color: "text-blue-400 bg-blue-400/10 border-blue-400/20", step: 2 },
  PRINTED: { label: "تمت الطباعة والتجهيز", color: "text-purple-400 bg-purple-400/10 border-purple-400/20", step: 3 },
  IN_TRANSIT: { label: "في الطريق مع مندوب الشحن", color: "text-indigo-400 bg-indigo-400/10 border-indigo-400/20", step: 4 },
  DELIVERED: { label: "تم التوصيل بنجاح", color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20", step: 5 },
  CANCELLED: { label: "ملغي", color: "text-rose-400 bg-rose-400/10 border-rose-400/20", step: 0 },
};

export function NfcOrdersTrackerCard() {
  const [orders, setOrders] = useState<NfcOrderDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = () => {
    setIsLoading(true);
    setError(null);
    fetch("/api/nfc-card/orders")
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!r.ok || !data?.success) {
          setError(data?.error || "تعذر تحميل طلبات بطاقات NFC");
          return;
        }
        if (Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      })
      .catch(() => setError("تعذر الاتصال بالخادم أثناء تحميل طلبات البطاقات"))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCancelPending = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      const res = await fetch(`/api/nfc-card/orders?id=${encodeURIComponent(orderId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: "CANCELLED" } : o))
        );
      } else {
        setError(data?.error || "تعذر إلغاء الطلب");
      }
    } catch {
      setError("حدث خطأ أثناء إلغاء الطلب");
    } finally {
      setCancellingId(null);
    }
  };

  if (isLoading && orders.length === 0) {
    return null;
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-semibold flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchOrders} className="underline cursor-pointer">إعادة المحاولة</button>
      </div>
    );
  }

  if (orders.length === 0) {
    return null;
  }

  return (
    <div className="bg-surface-container rounded-2xl p-5 border border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-primary" />
          <h3 className="font-bold text-sm text-on-surface">طلبات بطاقات NFC الفيزيائية</h3>
        </div>
        <button
          onClick={fetchOrders}
          type="button"
          className="text-xs text-on-surface-variant hover:text-primary transition flex items-center gap-1 cursor-pointer"
        >
          <RotateCw className="w-3 h-3" />
          <span>تحديث</span>
        </button>
      </div>

      <div className="space-y-3">
        {orders.map((order) => {
          const statusMeta = STATUS_MAP[order.status] || {
            label: order.status,
            color: "text-on-surface-variant bg-surface-container-high border-outline-variant/20",
            step: 1,
          };

          return (
            <div
              key={order.id}
              className="p-4 rounded-xl bg-surface-container-high/60 border border-outline-variant/20 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-on-surface">{order.recipientName}</span>
                    <span className="text-[10px] text-on-surface-variant font-mono">
                      ({order.country} · {order.city})
                    </span>
                    {order.isSandbox && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                        تجريبي
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">{order.streetAddress}</p>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusMeta.color}`}>
                    {statusMeta.label}
                  </span>
                  <span className="font-mono text-xs font-bold text-primary">
                    {order.amountTotal} {order.currency}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant">
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-primary" />
                  <span>شركة الشحن: <strong>{order.carrierNameAr || order.carrier}</strong></span>
                </div>

                <div className="flex items-center gap-3">
                  {order.status === "PENDING_PAYMENT" && (
                    <button
                      type="button"
                      disabled={cancellingId === order.id}
                      onClick={() => void handleCancelPending(order.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>إلغاء الطلب</span>
                    </button>
                  )}

                  {order.trackingNumber ? (
                    <div className="flex items-center gap-1.5 font-mono">
                      <span>تتبع:</span>
                      {order.trackingUrl ? (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline font-bold flex items-center gap-1"
                        >
                          <span>{order.trackingNumber}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="font-bold text-on-surface">{order.trackingNumber}</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] opacity-75">سيتم إصدار رقم التتبع فور الشحن</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
