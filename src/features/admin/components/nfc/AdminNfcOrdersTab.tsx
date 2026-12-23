"use client";

import React, { useState } from "react";
import { Package, RefreshCw, Loader2, SlidersHorizontal } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { AdminNfcOrdersTable, ORDER_STATUSES } from "./AdminNfcOrdersTable";
import { AdminNfcProductSettingsPanel } from "./AdminNfcProductSettingsPanel";
import { useAdminNfcOrders } from "../../hooks/useAdminNfcOrders";

export function AdminNfcOrdersTab() {
  const { t, locale, direction } = useTranslation();
  const s = useAdminNfcOrders(t);
  const [subtab, setSubtab] = useState<"orders" | "product">("orders");

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "orders", label: t("admin.nfc.subtabOrders"), icon: Package },
            { key: "product", label: t("admin.nfc.subtabProduct"), icon: SlidersHorizontal },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubtab(key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
              subtab === key
                ? "bg-primary text-on-primary border-primary shadow-sm"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:text-on-surface"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {subtab === "product" ? (
        <AdminNfcProductSettingsPanel />
      ) : (
        <>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-2.5">
          <Package className="w-5 h-5 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">{t("admin.nfc.title")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.nfc.subtitle")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => s.loadOrders(s.statusFilter)}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t("admin.shell.refresh")}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["ALL", ...ORDER_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => s.setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              s.statusFilter === st
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:text-on-surface"
            }`}
          >
            {t(`admin.nfc.statuses.${st}`)}
          </button>
        ))}
      </div>

      {s.error && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {s.error}
        </div>
      )}

      {s.loading ? (
        <div className="py-12 flex justify-center text-xs text-on-surface-variant gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>{t("admin.nfc.loading")}</span>
        </div>
      ) : s.orders.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-center text-xs text-on-surface-variant">
          {t("admin.nfc.empty")}
        </div>
      ) : (
        <AdminNfcOrdersTable
          orders={s.orders}
          expandedId={s.expandedId}
          updatingId={s.updatingId}
          trackingDrafts={s.trackingDrafts}
          trackingUrlDrafts={s.trackingUrlDrafts}
          copiedKey={s.copiedKey}
          onToggleExpand={(id) => s.setExpandedId((prev) => (prev === id ? null : id))}
          onPatchOrder={(id, payload) => void s.handlePatchOrder(id, payload)}
          onRefundOrder={(ord) => s.setRefundTarget(ord)}
          onDraftChange={(id, val) => s.setTrackingDrafts((prev) => ({ ...prev, [id]: val }))}
          onTrackingUrlChange={(id, val) => s.setTrackingUrlDrafts((prev) => ({ ...prev, [id]: val }))}
          onCopy={s.handleCopy}
          onExportSnapshot={(o, side, fmt) => void s.handleExportSnapshot(o, side, fmt)}
        />
      )}

      <ConfirmActionModal
        isOpen={Boolean(s.refundTarget)}
        title={t("admin.nfc.refundTitle")}
        description={t("admin.nfc.refundDesc")}
        confirmLabel={t("admin.nfc.refundBtn")}
        variant="danger"
        inputLabel={t("admin.nfc.refundReasonLabel")}
        defaultValue={t("admin.nfc.refundDefaultReason")}
        isLoading={Boolean(s.refundTarget && s.updatingId === s.refundTarget.id)}
        onClose={() => s.setRefundTarget(null)}
        onConfirm={(val) => void s.handleRefundOrder(val)}
      />
        </>
      )}
    </div>
  );
}
