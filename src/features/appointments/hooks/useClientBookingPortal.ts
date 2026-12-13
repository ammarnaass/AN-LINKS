"use client";

import { useCallback, useEffect, useState } from "react";
import type { PortalBookingData } from "../components/ClientBookingSummaryCard";
import {
  fetchClientBookingPortal,
  updateClientBookingPortal,
} from "../services/appointments.client";

/** Manage booking portal loading, cancellation, and rescheduling flows for ClientBookingPortal. */
export function useClientBookingPortal(
  bookingId: string,
  initialToken: string,
  t: (key: string) => string
) {
  const [booking, setBooking] = useState<PortalBookingData | null>(null);
  const [calendarUrls, setCalendarUrls] = useState<{ google?: string; outlook?: string; ics?: string }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);

  const loadBooking = useCallback(async () => {
    if (!initialToken) {
      setError(t("portals.bookingPortal.missingToken"));
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { ok, data } = await fetchClientBookingPortal(bookingId, initialToken);
      if (!ok || !data.success) {
        setError(data.error || t("portals.bookingPortal.verifyError"));
        return;
      }
      setBooking(data.booking as PortalBookingData);
      setCalendarUrls(data.calendarUrls || {});
      setError(null);
    } catch {
      setError(t("portals.bookingPortal.loadError"));
    } finally {
      setLoading(false);
    }
  }, [bookingId, initialToken, t]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleCancel = async (reason: string) => {
    setError(null);
    const { ok, data } = await updateClientBookingPortal(bookingId, initialToken, {
      action: "cancel",
      cancelReason: reason,
    });
    setShowCancel(false);
    if (!ok || !data.success) {
      setError(data.error || t("portals.bookingPortal.cancelError"));
      return;
    }
    setFeedback(t("portals.bookingPortal.cancelSuccess"));
    await loadBooking();
  };

  const handleReschedule = async (newStartTime: Date) => {
    setError(null);
    const { ok, data } = await updateClientBookingPortal(bookingId, initialToken, {
      action: "reschedule",
      newStartTime: newStartTime.toISOString(),
    });
    setShowReschedule(false);
    if (!ok || !data.success) {
      setError(data.error || t("portals.bookingPortal.rescheduleError"));
      return;
    }
    setFeedback(t("portals.bookingPortal.rescheduleSuccess"));
    await loadBooking();
  };

  return {
    booking,
    calendarUrls,
    loading,
    error,
    feedback,
    showCancel,
    setShowCancel,
    showReschedule,
    setShowReschedule,
    handleCancel,
    handleReschedule,
  };
}
