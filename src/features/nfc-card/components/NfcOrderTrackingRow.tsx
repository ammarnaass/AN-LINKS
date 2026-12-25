"use client";

import React from "react";
import { Link2 } from "lucide-react";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { NfcOrderTimeline } from "./NfcOrderTimeline";
import { NfcOrderTrackingFooter } from "./NfcOrderTrackingFooter";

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
  highlighted?: boolean;
  cancellingId: string | null;
  onCancelPending: (orderId: string) => void;
  onReorder?: (order: NfcOrderDTO) => void;
  t: (key: string) => string;
}

/** Single NFC order card displaying status badges, fulfillment timeline, URL, and actions. */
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
  const badgeStyle =
    STATUS_STYLE_MAP[order.status] || "text-on-surface-variant bg-surface-container-high border-outline-variant/20";
  const statusKey = `nfcStudio.orderStatus.${order.status}`;
  const translatedStatus = t(statusKey);
  const statusLabel = translatedStatus.startsWith("nfcStudio.") ? order.status : translatedStatus;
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

      <NfcOrderTimeline status={order.status} locale={locale} />

      {order.programmedUrl && (
        <div className="flex items-center gap-1.5 text-[10px] text-on-surface-variant font-mono bg-surface-container rounded-lg px-2.5 py-1.5 border border-outline-variant/15 truncate">
          <Link2 className="w-3 h-3 text-primary shrink-0" />
          <span className="truncate" dir="ltr">{order.programmedUrl}</span>
        </div>
      )}

      <NfcOrderTrackingFooter
        order={order}
        locale={locale}
        cancellingId={cancellingId}
        onCancelPending={onCancelPending}
        onReorder={onReorder}
        t={t}
      />
    </div>
  );
}
