"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { cancelAdminBooking, fetchAdminBookings } from "../services/admin-ops.client";
import type { AdminBookingItem, AdminBookingsStats } from "../types/admin-ops.types";

/** Manages admin bookings filtering, search loading, and booking cancellation. */
export function useAdminBookings() {
  const { t } = useTranslation();
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [stats, setStats] = useState<AdminBookingsStats | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const { ok, data: json } = await fetchAdminBookings(statusFilter, search);
      if (ok && json.success) {
        setBookings((json.bookings || []) as AdminBookingItem[]);
        setStats(json.stats || null);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const confirmAdminCancel = async (reason?: string) => {
    if (!pendingCancelId) return;
    const bookingId = pendingCancelId;
    setActionError(null);
    try {
      setCancellingId(bookingId);
      const { ok, data: json } = await cancelAdminBooking(
        bookingId,
        reason?.trim() || t("admin.bookings.cancelDefaultReason")
      );
      if (!ok || !json.success) {
        setActionError(json.error || t("admin.bookings.cancelError"));
        return;
      }
      setPendingCancelId(null);
      await loadData();
    } catch {
      setActionError(t("admin.bookings.networkError"));
    } finally {
      setCancellingId(null);
    }
  };

  return {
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
  };
}
