"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useTranslation } from "@/shared/i18n";
import { fetchOrderReceiptDetails } from "../services/orders.client";

export interface OrderReceiptData {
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

/** Loads order receipt data and generates ZATCA QR code data URL when applicable. */
export function useOrderReceipt(orderId: string | null) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<OrderReceiptData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return { receipt, qrDataUrl, loading, error };
}
