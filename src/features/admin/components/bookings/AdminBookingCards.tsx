"use client";

import React from "react";
import { CheckCircle2, Coins, Layers, XCircle } from "lucide-react";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";

export interface AdminBookingItem {
  id: string;
  clientName: string;
  clientEmail: string;
  startTime: string;
  status: string;
  amountPaid: number;
  platformCommission: number;
  creatorNetAmount: number;
  gatewayCode?: string | null;
  service?: { title: string; price: number; currency: string; durationMinutes: number } | null;
  creator?: { username: string; profile?: { displayName: string } | null } | null;
}

export interface AdminBookingsStats {
  totalBookings: number;
  confirmedOrCompleted: number;
  completedCount: number;
  totalServices: number;
  totalGmvSar: number;
  totalCommissionSar: number;
}

export function AdminBookingsStatsGrid({
  stats,
  intlLocale,
}: {
  stats: AdminBookingsStats;
  intlLocale: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.gmvTitle")}</span>
          <Coins className="w-4 h-4 text-amber-500" />
        </div>
        <div className="text-xl font-black text-on-surface">{stats.totalGmvSar.toLocaleString(intlLocale)} SAR</div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.commissionTitle")}</span>
          <Coins className="w-4 h-4 text-primary" />
        </div>
        <div className="text-xl font-black text-primary">{stats.totalCommissionSar.toLocaleString(intlLocale)} SAR</div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.activeSessionsTitle")}</span>
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="text-xl font-black text-on-surface">
          {stats.confirmedOrCompleted} {t("admin.bookings.completedSuffix").replace("{count}", String(stats.completedCount))}
        </div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.activeServicesTitle")}</span>
          <Layers className="w-4 h-4 text-sky-400" />
        </div>
        <div className="text-xl font-black text-on-surface">{stats.totalServices}</div>
      </div>
    </div>
  );
}

export function AdminBookingRowCard({
  booking: b,
  intlLocale,
  cancelling,
  onRequestCancel,
}: {
  booking: AdminBookingItem;
  intlLocale: string;
  cancelling: boolean;
  onRequestCancel: (bookingId: string) => void;
}) {
  const { t } = useTranslation();
  const isConfirmed = b.status === "CONFIRMED";
  const variant = isConfirmed ? "primary" : b.status === "COMPLETED" ? "success" : "error";

  return (
    <div className="p-4 rounded-2xl border border-outline-variant/25 bg-surface-container/35 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm">{b.clientName}</span>
          <AppBadge variant={variant} className="text-[10px]">{b.status}</AppBadge>
          <span className="text-xs text-primary font-semibold" dir="ltr">@{b.creator?.username}</span>
          {b.service && <span className="text-xs text-on-surface-variant">• {b.service.title}</span>}
        </div>
        <div className="text-[11px] text-on-surface-variant flex flex-wrap gap-3">
          <span>{b.clientEmail}</span>
          <span>• {new Date(b.startTime).toLocaleString(intlLocale)}</span>
          <span>• {t("admin.bookings.paidLabel")} <strong>{b.amountPaid} {b.service?.currency || "SAR"}</strong></span>
          <span>• {t("admin.bookings.commissionLabel")} <strong className="text-primary">{b.platformCommission}</strong></span>
        </div>
      </div>
      {isConfirmed && (
        <button
          type="button"
          disabled={cancelling}
          onClick={() => onRequestCancel(b.id)}
          className="px-3 py-1.5 rounded-xl bg-error/10 text-error hover:bg-error/20 text-xs font-bold inline-flex items-center gap-1 self-end md:self-center cursor-pointer"
        >
          <XCircle className="w-3.5 h-3.5" /> {t("admin.bookings.adminCancelBtn")}
        </button>
      )}
    </div>
  );
}
