"use client";

import React, { useState } from "react";
import { Search, Calendar as CalendarIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CancelBookingModal } from "./CancelBookingModal";
import { BookingRecordCard } from "./BookingRecordCard";

export interface BookingRecord {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string | null;
  clientNotes?: string | null;
  startTime: string | Date;
  endTime: string | Date;
  status: string;
  amountPaid?: number;
  creatorNetAmount?: number;
  gatewayCode?: string | null;
  meetingUrl?: string | null;
  service?: {
    title: string;
    price: number;
    currency: string;
    durationMinutes: number;
    meetingType?: string;
    meetingLocation?: string | null;
  } | null;
}

interface BookingsListTabProps {
  bookings: BookingRecord[];
  creatorTimezone: string;
  onStatusChange: (
    id: string,
    status: "COMPLETED" | "CANCELLED",
    cancelReason?: string
  ) => Promise<void>;
}

const FILTER_OPTIONS = [
  { id: "ALL", labelKey: "appointments.filterAll" },
  { id: "CONFIRMED", labelKey: "appointments.filterConfirmed" },
  { id: "COMPLETED", labelKey: "appointments.filterCompleted" },
  { id: "CANCELLED", labelKey: "appointments.filterCancelled" },
];

export function BookingsListTab({
  bookings,
  creatorTimezone,
  onStatusChange,
}: BookingsListTabProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [cancellingTarget, setCancellingTarget] = useState<BookingRecord | null>(null);

  const filtered = bookings.filter((b) => {
    const q = search.toLowerCase();
    const matchesSearch =
      b.clientName.toLowerCase().includes(q) ||
      b.clientEmail.toLowerCase().includes(q) ||
      (b.clientPhone || "").includes(q);
    return matchesSearch && (statusFilter === "ALL" || b.status === statusFilter);
  });

  const handleComplete = async (id: string) => {
    try {
      setUpdatingId(id);
      await onStatusChange(id, "COMPLETED");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("appointments.searchBookingsPlaceholder")}
            className="w-full ps-10 pe-4 py-2 rounded-xl text-xs bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-1.5 p-1 bg-surface-container-high/60 rounded-xl border border-outline-variant/20 text-xs overflow-x-auto">
          {FILTER_OPTIONS.map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-all ${
                statusFilter === f.id
                  ? "bg-primary text-on-primary shadow-sm font-bold"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {t(f.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-outline-variant/30 bg-surface-container/20">
          <CalendarIcon className="w-10 h-10 text-on-surface-variant/40 mx-auto mb-2" />
          <p className="text-sm font-medium text-on-surface-variant">{t("appointments.noMatchingBookings")}</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((b) => (
            <BookingRecordCard
              key={b.id}
              booking={b}
              creatorTimezone={creatorTimezone}
              updating={updatingId === b.id}
              onComplete={(id) => void handleComplete(id)}
              onRequestCancel={setCancellingTarget}
            />
          ))}
        </div>
      )}

      {cancellingTarget && (
        <CancelBookingModal
          clientName={cancellingTarget.clientName}
          onCancel={() => setCancellingTarget(null)}
          onConfirm={async (reason) => {
            await onStatusChange(cancellingTarget.id, "CANCELLED", reason);
            setCancellingTarget(null);
          }}
        />
      )}
    </div>
  );
}
