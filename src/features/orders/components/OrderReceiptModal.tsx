"use client";

import React, { useEffect, useId, useState } from "react";
import Image from "next/image";
import { Receipt, X, Loader2, Printer } from "lucide-react";
import QRCode from "qrcode";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { fetchOrderReceiptDetails } from "../services/orders.client";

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
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [receipt, setReceipt] = useState<OrderReceiptData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(Boolean(orderId), onClose);

  useEffect(() => {
    if (!orderId) {
      setReceipt(null);
      setQrDataUrl(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setReceipt(null);
    setQrDataUrl(null);
    setError(null);
    fetchOrderReceiptDetails(orderId)
      .then(async ({ ok, data }) => {
        const d = data as { success?: boolean; receipt?: OrderReceiptData; error?: string };
        if (!active) return;
        if (!ok || !d?.success || !d.receipt) {
          setError(d?.error || t("store.receiptLoadError"));
          return;
        }
        setReceipt(d.receipt);
        if (d.receipt.zatcaQr) {
          const qrUrl = await QRCode.toDataURL(d.receipt.zatcaQr, { width: 112, margin: 1 }).catch(() => null);
          if (active) setQrDataUrl(qrUrl);
        }
      })
      .catch(() => {
        if (active) setError(t("store.receiptNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, t]);

  if (!orderId) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      dir={direction}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-surface-container border border-outline-variant/40 p-6 space-y-4 shadow-2xl print:border-none print:shadow-none print:bg-white print:p-0">
        <div className="flex items-center justify-between print:hidden">
          <h3 id={titleId} className="text-sm font-black text-on-surface flex items-center gap-1.5">
            <Receipt className="w-4 h-4 text-primary" />
            <span>{t("store.receiptTitle")}</span>
          </h3>
          <div className="flex items-center gap-1.5">
            {receipt && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-2.5 py-1 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t("store.printBtn")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="p-1.5 rounded-xl hover:bg-surface-container-high cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : error || !receipt ? (
          <div className="p-4 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-semibold text-center">
            {error || t("store.receiptUnavailable")}
          </div>
        ) : (
          <div className="print-invoice-sheet space-y-3 text-xs bg-surface-container-low rounded-2xl p-4 border border-outline-variant/20">
            <div className="space-y-1.5">
              <p><strong>{t("store.receiptOrderId")}</strong> <span className="font-mono" dir="ltr">{receipt.orderId}</span></p>
              <p><strong>{t("store.receiptIssuedAt")}</strong> <span className="font-mono">{new Date(receipt.issuedAt).toLocaleString(toIntlLocale(locale))}</span></p>
              <p><strong>{t("store.receiptSeller")}</strong> {receipt.sellerName}</p>
              <p><strong>{t("store.receiptVatNumber")}</strong> {receipt.vatNumber || t("store.receiptVatExempt")}</p>
              <p><strong>{t("store.receiptProduct")}</strong> {receipt.productTitle}</p>
              <p><strong>{t("store.receiptBuyer")}</strong> <span dir="ltr">{receipt.buyerEmail}</span></p>
              <hr className="border-outline-variant/20 my-2" />
              <p><strong>{t("store.receiptSubtotal")}</strong> <span className="font-mono">{receipt.subtotal.toFixed(2)} {receipt.currency}</span></p>
              <p><strong>{t("store.receiptVatLine", { rate: Math.round(receipt.vatRate * 100) })}</strong> <span className="font-mono">{receipt.taxAmount.toFixed(2)} {receipt.currency}</span></p>
              <p className="text-sm font-black text-emerald-400">{t("store.receiptTotal")} <span className="font-mono">{receipt.totalWithVat.toFixed(2)} {receipt.currency}</span></p>
            </div>
            {receipt.zatcaQr && (
              <div className="pt-2 border-t border-outline-variant/20 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold text-emerald-400">{t("store.receiptZatcaLabel")}</p>
                  <p className="font-mono text-[10px] break-all text-on-surface-variant" dir="ltr">{receipt.zatcaQr}</p>
                </div>
                {qrDataUrl && (
                  <Image
                    unoptimized
                    width={96}
                    height={96}
                    src={qrDataUrl}
                    alt="ZATCA Phase 1 QR"
                    className="w-24 h-24 rounded-lg bg-white p-1 shrink-0 border border-outline-variant/30"
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
