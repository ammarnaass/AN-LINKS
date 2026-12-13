"use client";

import React from "react";
import { Truck, ExternalLink, XCircle } from "lucide-react";
import type { NfcOrderDTO } from "../types/nfc-orders.types";

const STATUS_STYLE_MAP: Record<string, string> = {
  PENDING_PAYMENT: "text-amber-400 bg-amber-400/10 border-amber-400/20",
  PAID_PENDING_PRINT: "text-blue-400 bg-blue-400/10 border-blue-400/20",
  PRINTED: "text-purple-400 bg-purple-400/10 border-purple-400/20",
  IN_TRANSIT: "text-indigo-400 bg-indigo-400/10 border-indigo-400/20",
  DELIVERED: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  CANCELLED: "text-rose-400 bg-rose-400/10 border-rose-400/20",
  REFUND_PENDING: "text-amber-400 bg-amber-400/10 border-amber-400/20",
  REFUNDED: "text-purple-400 bg-purple-400/10 border-purple-400/20",
};

interface NfcOrderTrackingRowProps {
  order: NfcOrderDTO;
  locale: string;
  cancellingId: string | null;
  onCancelPending: (orderId: string) => void;
  t: (key: string) => string;
}

export function NfcOrderTrackingRow({
  order,
  locale,
  cancellingId,
  onCancelPending,
  t,
}: NfcOrderTrackingRowProps) {
  const badgeStyle =
    STATUS_STYLE_MAP[order.status] || "text-on-surface-variant bg-surface-container-high border-outline-variant/20";
  const statusKey = `nfcStudio.orderStatus.${order.status}`;
  const translatedStatus = t(statusKey);
  const statusLabel = translatedStatus.startsWith("nfcStudio.") ? order.status : translatedStatus;
  const carrierLabel = locale === "ar" ? (order.carrierNameAr || order.carrier) : order.carrier;

  return (
    <div className="p-4 rounded-xl bg-surface-container-high/60 border border-outline-variant/20 space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs text-on-surface">{order.recipientName}</span>
            <span className="text-[10px] text-on-surface-variant font-mono">
              ({order.country} · {order.city})
            </span>
            {order.isSandbox && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                {t("nfcStudio.ordersSandbox")}
              </span>
            )}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">{order.streetAddress}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
            {statusLabel}
          </span>
          <span className="font-mono text-xs font-bold text-primary">
            {order.amountTotal} {order.currency}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant">
        <div className="flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-primary" />
          <span>{t("nfcStudio.ordersCarrier")} <strong>{carrierLabel}</strong></span>
        </div>

        <div className="flex items-center gap-3">
          {order.status === "PENDING_PAYMENT" && (
            <button
              type="button"
              disabled={cancellingId === order.id}
              onClick={() => void onCancelPending(order.id)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 hover:underline cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>{t("nfcStudio.ordersCancelBtn")}</span>
            </button>
          )}

          {order.trackingNumber ? (
            <div className="flex items-center gap-1.5 font-mono">
              <span>{t("nfcStudio.ordersTrackingPrefix")}</span>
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
            <span className="text-[11px] opacity-75">{t("nfcStudio.ordersTrackingPending")}</span>
          )}
        </div>
      </div>
    </div>
  );
}
