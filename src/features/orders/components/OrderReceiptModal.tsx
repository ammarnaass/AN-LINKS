"use client";

import React, { useEffect, useState } from "react";
import { Receipt, X, Loader2 } from "lucide-react";

interface OrderReceiptData {
  orderId: string;
  sellerName: string;
  vatNumber: string | null;
  productTitle: string;
  buyerEmail: string;
  currency: string;
  subtotal: number;
  vatRate: number;
  taxAmount: number;
  totalWithVat: number;
  issuedAt: string;
  zatcaQr: string | null;
}

export function OrderReceiptModal({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  const [receipt, setReceipt] = useState<OrderReceiptData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setReceipt(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setReceipt(null);
    setError(null);
    fetch(`/api/orders/${encodeURIComponent(orderId)}/receipt`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (!r.ok || !d?.success || !d.receipt) {
          setError(d?.error || "تعذر تحميل بيانات الإيصال الضريبي");
          return;
        }
        setReceipt(d.receipt);
      })
      .catch(() => {
        if (active) setError("تعذر الاتصال بالخادم أثناء جلب الإيصال");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (!orderId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md rounded-3xl bg-surface-container border border-outline-variant/40 p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-on-surface flex items-center gap-1.5">
            <Receipt className="w-4 h-4 text-primary" />
            <span>إيصال الطلب الضريبي</span>
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-surface-container-high">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : error || !receipt ? (
          <div className="p-4 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-semibold text-center">
            {error || "الإيصال غير متاح حالياً."}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/20 space-y-1.5">
              <p><strong>البائع:</strong> {receipt.sellerName}</p>
              <p><strong>الرقم الضريبي:</strong> {receipt.vatNumber || "غير مسجل (معفى 0%)"}</p>
              <p><strong>المنتج:</strong> {receipt.productTitle}</p>
              <p><strong>المشتري:</strong> <span dir="ltr">{receipt.buyerEmail}</span></p>
              <hr className="border-outline-variant/20 my-2" />
              <p><strong>المبلغ قبل الضريبة:</strong> {receipt.subtotal} {receipt.currency}</p>
              <p><strong>ضريبة القيمة المضافة ({Math.round(receipt.vatRate * 100)}%):</strong> {receipt.taxAmount} {receipt.currency}</p>
              <p className="text-sm font-black text-emerald-400">الإجمالي: {receipt.totalWithVat} {receipt.currency}</p>
            </div>
            {receipt.zatcaQr && (
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-emerald-500/30 space-y-1">
                <p className="font-bold text-emerald-400">رمز ZATCA Phase 1 TLV Base64:</p>
                <p className="font-mono text-[10px] break-all text-on-surface-variant" dir="ltr">{receipt.zatcaQr}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
