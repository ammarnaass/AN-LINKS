"use client";

import React from "react";
import { XCircle } from "lucide-react";
import { AppBadge } from "@/shared/ui/AppBadge";
import { useTranslation } from "@/shared/i18n";
import type { AdminBookingItem } from "../../types/admin-ops.types";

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
