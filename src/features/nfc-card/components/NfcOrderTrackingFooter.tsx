"use client";

import React, { useState } from "react";
import { Truck, ExternalLink, XCircle, Copy, Check, RotateCw } from "lucide-react";
import type { NfcOrderDTO } from "../types/nfc-orders.types";

interface NfcOrderTrackingFooterProps {
  order: NfcOrderDTO;
  locale: string;
  cancellingId: string | null;
  onCancelPending: (orderId: string) => void;
  onReorder?: (order: NfcOrderDTO) => void;
  t: (key: string) => string;
}

/** Carrier details, cancel/reorder actions, and copyable/external tracking control. */
export function NfcOrderTrackingFooter({
  order,
  locale,
  cancellingId,
  onCancelPending,
  onReorder,
  t,
}: NfcOrderTrackingFooterProps) {
  const [copiedTrack, setCopiedTrack] = useState(false);
  const carrierLabel = locale === "ar" ? (order.carrierNameAr || order.carrier) : order.carrier;
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant">
      <div className="flex items-center gap-1.5">
        <Truck className="w-3.5 h-3.5 text-primary" />
        <span>{t("nfcStudio.ordersCarrier")} <strong>{carrierLabel}</strong></span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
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

        {onReorder && (
          <button
            type="button"
            onClick={() => onReorder(order)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            <span>{l("إعادة الطلب", "Reorder", "Commander à nouveau")}</span>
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
                dir="ltr"
                className="text-primary hover:underline font-bold flex items-center gap-1"
              >
                <span>{order.trackingNumber}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <button
                type="button"
                dir="ltr"
                onClick={() => {
                  navigator.clipboard?.writeText(order.trackingNumber || "").catch(() => {});
                  setCopiedTrack(true);
                  setTimeout(() => setCopiedTrack(false), 1600);
                }}
                className="font-bold text-on-surface inline-flex items-center gap-1 hover:text-primary cursor-pointer"
              >
                <span>{order.trackingNumber}</span>
                {copiedTrack ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 opacity-70" />}
              </button>
            )}
          </div>
        ) : (
          <span className="text-[11px] opacity-75">{t("nfcStudio.ordersTrackingPending")}</span>
        )}
      </div>
    </div>
  );
}
