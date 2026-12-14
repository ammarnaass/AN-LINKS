"use client";

import React from "react";
import { Calendar, Search, Loader2, RefreshCw } from "lucide-react";
import { ConfirmActionModal } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { useAdminBookings } from "../../hooks/useAdminBookings";
import { AdminBookingRowCard } from "./AdminBookingRowCard";
import { AdminBookingsStatsGrid } from "./AdminBookingsStatsGrid";

export function AdminBookingsTab() {
  const { t, locale, direction } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const {
    bookings,
    stats,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    loading,
    cancellingId,
    pendingCancelId,
    setPendingCancelId,
    actionError,
    loadData,
    confirmAdminCancel,
  } = useAdminBookings();

  const statusFilters = [
    { id: "ALL", label: t("admin.bookings.filterAll") },
    { id: "CONFIRMED", label: t("admin.bookings.filterConfirmed") },
    { id: "COMPLETED", label: t("admin.bookings.filterCompleted") },
    { id: "CANCELLED", label: t("admin.bookings.filterCancelled") },
  ];

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      {actionError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-xs font-bold">
          {actionError}
        </div>
      )}
      {stats && <AdminBookingsStatsGrid stats={stats} intlLocale={intlLocale} />}

      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.bookings.searchPlaceholder")}
            className="w-full ps-10 pe-4 py-2 rounded-xl text-xs bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 p-1 bg-surface-container-high/60 rounded-xl border border-outline-variant/20 text-xs">
            {statusFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  statusFilter === f.id ? "bg-primary text-on-primary font-bold" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
            title={t("admin.shell.refresh")}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : bookings.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-outline-variant/30 text-xs text-on-surface-variant">
          <Calendar className="w-8 h-8 mx-auto mb-2 opacity-40" />
          {t("admin.bookings.empty")}
        </div>
      ) : (
        <div className="grid gap-3">
          {bookings.map((b) => (
            <AdminBookingRowCard
              key={b.id}
              booking={b}
              intlLocale={intlLocale}
              cancelling={cancellingId === b.id}
              onRequestCancel={setPendingCancelId}
            />
          ))}
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(pendingCancelId)}
        title={t("admin.bookings.cancelPromptTitle")}
        description={t("admin.bookings.cancelPromptDesc")}
        inputLabel={t("admin.bookings.cancelReasonLabel")}
        defaultValue={t("admin.bookings.cancelDefaultReason")}
        confirmLabel={t("admin.bookings.adminCancelBtn")}
        isLoading={Boolean(pendingCancelId && cancellingId === pendingCancelId)}
        onClose={() => setPendingCancelId(null)}
        onConfirm={confirmAdminCancel}
      />
    </div>
  );
}
