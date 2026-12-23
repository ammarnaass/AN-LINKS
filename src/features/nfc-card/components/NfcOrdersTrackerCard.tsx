"use client";

import React from "react";
import { Package, RotateCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { useNfcOrdersTracker } from "../hooks/useNfcOrdersTracker";
import { NfcOrderTrackingRow } from "./NfcOrderTrackingRow";

export function NfcOrdersTrackerCard({
  highlightOrderId,
  onReorder,
}: {
  highlightOrderId?: string | null;
  onReorder?: (order: NfcOrderDTO) => void;
}) {
  const { t, locale, direction } = useTranslation();
  const { orders, isLoading, cancellingId, error, fetchOrders, handleCancelPending } =
    useNfcOrdersTracker(t);

  if (isLoading && orders.length === 0) {
    return null;
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-semibold flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchOrders} className="underline cursor-pointer">{t("store.retry")}</button>
      </div>
    );
  }

  if (orders.length === 0) {
    return null;
  }

  return (
    <div dir={direction} className="bg-surface-container rounded-2xl p-5 border border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-primary" />
          <h3 className="font-bold text-sm text-on-surface">{t("nfcStudio.ordersTitle")}</h3>
        </div>
        <button
          onClick={fetchOrders}
          type="button"
          className="text-xs text-on-surface-variant hover:text-primary transition flex items-center gap-1 cursor-pointer"
        >
          <RotateCw className="w-3 h-3" />
          <span>{t("store.refresh")}</span>
        </button>
      </div>

      <div className="space-y-3">
        {orders.map((order) => (
          <NfcOrderTrackingRow
            key={order.id}
            order={order}
            locale={locale}
            highlighted={highlightOrderId === order.id}
            cancellingId={cancellingId}
            onCancelPending={handleCancelPending}
            onReorder={onReorder}
            t={t}
          />
        ))}
      </div>
    </div>
  );
}
