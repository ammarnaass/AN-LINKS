"use client";

import React, { useState } from "react";
import { Truck, ExternalLink, XCircle, CheckCircle2, Link2, Copy, Check, RotateCw } from "lucide-react";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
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

const TIMELINE_STEPS = ["PAID_PENDING_PRINT", "PRINTED", "IN_TRANSIT", "DELIVERED"] as const;

interface NfcOrderTrackingRowProps {
  order: NfcOrderDTO;
  locale: string;
  highlighted?: boolean;
  cancellingId: string | null;
  onCancelPending: (orderId: string) => void;
  onReorder?: (order: NfcOrderDTO) => void;
  t: (key: string) => string;
}

export function NfcOrderTrackingRow({
  order,
  locale,
  highlighted = false,
  cancellingId,
  onCancelPending,
  onReorder,
  t,
}: NfcOrderTrackingRowProps) {
  const { formatPrice } = useUserCurrency();
  const [copiedTrack, setCopiedTrack] = useState(false);
  const badgeStyle =
    STATUS_STYLE_MAP[order.status] || "text-on-surface-variant bg-surface-container-high border-outline-variant/20";
  const statusKey = `nfcStudio.orderStatus.${order.status}`;
  const translatedStatus = t(statusKey);
  const statusLabel = translatedStatus.startsWith("nfcStudio.") ? order.status : translatedStatus;
  const carrierLabel = locale === "ar" ? (order.carrierNameAr || order.carrier) : order.carrier;
  const activeStepIdx = TIMELINE_STEPS.indexOf(order.status as (typeof TIMELINE_STEPS)[number]);
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const stepLabels: Record<(typeof TIMELINE_STEPS)[number], string> = {
    PAID_PENDING_PRINT: l("تم الدفع", "Paid", "Payé"),
    PRINTED: l("مطبوعة ومبرمجة", "Printed", "Imprimée"),
    IN_TRANSIT: l("في الشحن", "Shipped", "Expédiée"),
    DELIVERED: l("تم التوصيل", "Delivered", "Livrée"),
  };

  const snapMaterial = order.designSnapshot?.material;
  const snapMaterialLabel = snapMaterial ? t(`nfcStudio.materials.${snapMaterial}`) : null;

  return (
    <div
      id={`nfc-order-${order.id}`}
      className={`p-4 rounded-xl bg-surface-container-high/60 border space-y-3 transition-all ${
        highlighted ? "border-primary ring-2 ring-primary/30" : "border-outline-variant/20"
      }`}
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-xs text-on-surface">{order.recipientName}</span>
            {(order.quantity ?? 1) > 1 && (
              <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono font-bold">
                ×{order.quantity}
              </span>
            )}
            <span className="text-[10px] text-on-surface-variant font-mono">
              ({order.country} · {order.city})
            </span>
            {snapMaterialLabel && !snapMaterialLabel.startsWith("nfcStudio.") && (
              <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-semibold text-on-surface-variant border border-outline-variant/20">
                {snapMaterialLabel}
              </span>
            )}
            {order.couponCode && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-mono font-bold">
                {order.couponCode}
              </span>
            )}
            {order.isSandbox && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                {t("nfcStudio.ordersSandbox")}
              </span>
            )}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">{order.streetAddress}</p>
          {order.orderNotes && (
            <p className="text-[11px] text-on-surface-variant/80 italic mt-0.5">{order.orderNotes}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
            {statusLabel}
          </span>
          <span className="font-mono text-xs font-bold text-primary">
            {formatPrice(order.amountTotal, order.currency, order.currency)}
          </span>
        </div>
      </div>

      {activeStepIdx >= 0 && (
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {TIMELINE_STEPS.map((st, idx) => {
            const done = idx <= activeStepIdx;
            return (
              <div key={st} className="flex flex-col gap-1">
                <div className={`h-1 rounded-full transition-colors ${done ? "bg-primary" : "bg-outline-variant/30"}`} />
                <span className={`text-[10px] font-semibold flex items-center gap-0.5 ${done ? "text-primary" : "text-on-surface-variant/70"}`}>
                  {done && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                  <span className="truncate">{stepLabels[st]}</span>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {order.programmedUrl && (
        <div className="flex items-center gap-1.5 text-[10px] text-on-surface-variant font-mono bg-surface-container rounded-lg px-2.5 py-1.5 border border-outline-variant/15 truncate">
          <Link2 className="w-3 h-3 text-primary shrink-0" />
          <span className="truncate" dir="ltr">{order.programmedUrl}</span>
        </div>
      )}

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
    </div>
  );
}
