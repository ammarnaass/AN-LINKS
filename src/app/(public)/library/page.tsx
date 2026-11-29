"use client";

import React, { useEffect, useState } from "react";
import { Mail, Download, Receipt, PackageCheck, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { BuyerLibraryOrderItem } from "@/features/orders/server/buyer-library.service";

export default function BuyerLibraryPage() {
  const [email, setEmail] = useState("");
  const [tokenEmail, setTokenEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<BuyerLibraryOrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = new URLSearchParams(window.location.search).get("token")?.trim();
    if (!token) return;

    setLoading(true);
    fetch(`/api/library/orders?token=${encodeURIComponent(token)}`)
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!ok || !d.success) {
          setError(d.error || "انتهت صلاحية رابط الاستعادة، اطلب رابطاً جديداً");
          return;
        }
        setTokenEmail(d.email);
        setOrders(d.orders || []);
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  }, []);

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/library/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "تعذر إرسال رابط الدخول");
        return;
      }
      setStatusMessage(json.message);
      setEmail("");
    } catch {
      setError("حدث خطأ في الاتصال");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-surface text-on-surface py-12 px-4 sm:px-6" dir="rtl">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-black">مكتبة المشتريات والفواتير</h1>
          </div>
          <Link href="/" className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
            <span>الرئيسية</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {!tokenEmail ? (
          <form
            onSubmit={handleRequestLink}
            className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-4"
          >
            <p className="text-xs text-on-surface-variant leading-relaxed">
              أدخل البريد الإلكتروني الذي استخدمته عند الشراء لإرسال رابط دخول مؤقت يتيح لك إعادة تحميل ملفاتك الرقمية وفواتيرك الضريبية.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="buyer@example.com"
                className="flex-1 px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs text-on-surface text-right"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-primary text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{loading ? "جاري الإرسال..." : "إرسال رابط الاستعادة"}</span>
              </button>
            </div>
            {statusMessage && <p className="text-xs text-emerald-400 font-bold">{statusMessage}</p>}
            {error && <p className="text-xs text-error font-medium">{error}</p>}
          </form>
        ) : (
          <section className="space-y-3">
            <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">المشتريات المسجلة للبريد:</span>
              <span className="font-mono font-bold text-primary">{tokenEmail}</span>
            </div>

            {loading ? (
              <p className="text-xs text-on-surface-variant py-6 text-center">جاري تحميل المشتريات...</p>
            ) : orders.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-6 text-center">لا توجد طلبات مدفوعة لهذا البريد.</p>
            ) : (
              orders.map((order) => (
                <div
                  key={order.orderId}
                  className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold">{order.productTitle}</h3>
                    <p className="text-[11px] font-mono text-on-surface-variant">
                      {order.amount} {order.currency} • {new Date(order.createdAt).toLocaleDateString("ar-SA")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {order.downloadUrl && (
                      <a
                        href={order.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-primary text-slate-950 text-xs font-bold flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل / فتح</span>
                      </a>
                    )}
                    <a
                      href={order.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-surface-container-high border border-outline-variant/40 text-xs font-bold flex items-center gap-1"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>فاتورة ZATCA</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </main>
  );
}
