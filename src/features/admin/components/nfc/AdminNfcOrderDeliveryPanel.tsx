"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";

interface AdminNfcOrderDeliveryPanelProps {
  order: AdminNfcOrderRow;
  draftTrack: string;
  draftTrackUrl: string;
  updatingId: string | null;
  onDraftChange: (value: string) => void;
  onTrackingUrlChange: (value: string) => void;
  onSaveTracking: () => void;
  onRefund: () => void;
  canRefund: boolean;
}

export function AdminNfcOrderDeliveryPanel({
  order,
  draftTrack,
  draftTrackUrl,
  updatingId,
  onDraftChange,
  onTrackingUrlChange,
  onSaveTracking,
  onRefund,
  canRefund,
}: AdminNfcOrderDeliveryPanelProps) {
  const { locale, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) => (locale === "en" ? en : locale === "fr" ? fr : ar);

  return (
    <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1.5 text-xs">
      <div className="font-bold text-on-surface">{t("admin.nfc.deliveryTitle")}</div>
      <div className="text-on-surface-variant">
        {t("admin.nfc.phoneLabel")}{" "}
        <span className="font-mono text-on-surface" dir="ltr">{order.phoneNumber}</span>
      </div>
      <div className="text-on-surface-variant">
        {t("admin.nfc.addressLabel")} {order.country} — {order.city}
        {order.district ? ` — ${t("admin.nfc.districtPrefix")} ${order.district}` : ""} — {order.streetAddress}
        {order.postalCode ? ` (${t("admin.nfc.postalPrefix")} ${order.postalCode})` : ""}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-on-surface-variant">
        <span>{l("الكمية:", "Qty:", "Qté :")} <strong className="text-on-surface font-mono">×{order.quantity ?? 1}</strong></span>
        {order.couponCode && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono text-[10px] font-bold">
            {order.couponCode}
          </span>
        )}
      </div>
      {order.orderNotes && (
        <div className="p-2 rounded-lg bg-surface-container-low border border-outline-variant/15 text-[11px] text-on-surface-variant">
          <strong className="text-on-surface">{l("ملاحظات الطلب:", "Order notes:", "Notes :")}</strong> {order.orderNotes}
        </div>
      )}

      <div className="pt-2 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={draftTrack}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder={t("admin.nfc.trackingPlaceholder")}
            dir="ltr"
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
          />
          <input
            type="url"
            value={draftTrackUrl}
            onChange={(e) => onTrackingUrlChange(e.target.value)}
            placeholder="https://tracking.carrier.com/..."
            dir="ltr"
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={updatingId === order.id || !draftTrack.trim()}
            onClick={onSaveTracking}
            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[11px] font-bold cursor-pointer disabled:opacity-50"
          >
            {t("admin.nfc.saveTrackingBtn")}
          </button>
          {canRefund && (
            <button
              type="button"
              disabled={updatingId === order.id}
              onClick={onRefund}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-error/15 text-error text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t("admin.nfc.refundBtn")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
