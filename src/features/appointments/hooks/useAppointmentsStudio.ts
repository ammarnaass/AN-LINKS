"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AvailabilityExceptionItem,
  AvailabilityRuleInput,
  BookingOverviewStats,
  ConsultationServiceItem,
} from "../types/appointments.types";
import type { BookingRecord } from "../types/booking-records.types";
import {
  fetchAppointmentsOverview,
  saveAppointmentsAvailability,
  updateBookingStatusRequest,
} from "../services/appointments.client";

/** Load and mutate creator appointments overview, booking statuses, and weekly availability rules. */
export function useAppointmentsStudio(t: (key: string) => string) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<BookingOverviewStats>({
    totalBookings: 0,
    upcomingConfirmed: 0,
    completedBookings: 0,
    totalRevenue: 0,
    netRevenue: 0,
    currency: "SAR",
  });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ConsultationServiceItem[]>([]);
  const [availability, setAvailability] = useState<AvailabilityRuleInput[]>([]);
  const [timezone, setTimezone] = useState("Asia/Riyadh");
  const [exceptions, setExceptions] = useState<AvailabilityExceptionItem[]>([]);
  const [quota, setQuota] = useState({
    allowAppointments: true,
    maxServices: 100,
    allowPaidServices: true,
    storeCommissionRate: 5.0,
  });

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { ok, data } = await fetchAppointmentsOverview();
      if (ok && data.success) {
        if (data.stats) setStats(data.stats);
        setBookings(data.bookings || []);
        setServices(data.services || []);
        setAvailability(data.availability || []);
        if (data.timezone) setTimezone(data.timezone);
        setExceptions(data.exceptions || []);
        if (data.quota) setQuota(data.quota);
      } else {
        setError(data.error || t("appointments.loadError"));
      }
    } catch {
      setError(t("appointments.loadNetError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleStatusChange = async (
    id: string,
    status: "COMPLETED" | "CANCELLED",
    cancelReason?: string
  ) => {
    setError(null);
    try {
      const { ok, data } = await updateBookingStatusRequest(id, status, cancelReason);
      if (ok && data.success !== false) {
        await fetchOverview();
      } else {
        setError(data.error || t("appointments.updateStatusError"));
      }
    } catch {
      setError(t("appointments.updateStatusNetError"));
    }
  };

  const handleSaveAvailability = async (
    rules: AvailabilityRuleInput[],
    nextTimezone: string
  ): Promise<boolean> => {
    setError(null);
    try {
      const { ok, data } = await saveAppointmentsAvailability(rules, nextTimezone);
      if (ok && data.success !== false) {
        await fetchOverview();
        return true;
      }
      setError(data.error || t("appointments.saveAvailError"));
      return false;
    } catch {
      setError(t("appointments.saveAvailNetError"));
      return false;
    }
  };

  return {
    loading,
    error,
    stats,
    bookings,
    services,
    availability,
    timezone,
    exceptions,
    quota,
    fetchOverview,
    handleStatusChange,
    handleSaveAvailability,
  };
}
