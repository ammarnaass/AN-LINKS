"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  ConsultationServiceItem,
  ConsultationSlot,
  PublicGatewayOption,
} from "../types/appointments.types";
import { addDaysToDateStr } from "../utils/timezone";
import { fetchBioAvailableSlots } from "../services/appointments.client";

/** Manage 14-day calendar window, available slots fetching, holiday/closed masks, and gateway options. */
export function useBookingDateSlots(params: {
  username: string;
  service: ConsultationServiceItem;
  initialTimezone: string;
  isPreview: boolean;
  t: (key: string) => string;
}) {
  const { username, service, initialTimezone, isPreview, t } = params;
  const [timezone, setTimezone] = useState(initialTimezone);
  const dates = useMemo(() => {
    const todayInZone = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
    return Array.from({ length: 14 }, (_, i) => addDaysToDateStr(todayInZone, i));
  }, [timezone]);

  const [selectedDate, setSelectedDate] = useState(() => dates[0]);
  const [slots, setSlots] = useState<ConsultationSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [availableDaysMask, setAvailableDaysMask] = useState<number[] | null>(null);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [blockReason, setBlockReason] = useState<string | null>(null);
  const [gateways, setGateways] = useState<PublicGatewayOption[]>([]);

  useEffect(() => {
    if (isPreview) {
      const start = new Date(`${selectedDate}T10:00:00.000Z`);
      const end = new Date(start.getTime() + service.durationMinutes * 60_000);
      setSlots([
        { slotDate: selectedDate, startTime: "10:00", endTime: "10:45", startDateTime: start, endDateTime: end, isAvailable: true },
        { slotDate: selectedDate, startTime: "13:00", endTime: "13:45", startDateTime: new Date(start.getTime() + 3 * 3600_000), endDateTime: new Date(end.getTime() + 3 * 3600_000), isAvailable: true },
      ]);
      setGateways([{ code: "mada", nameAr: "مدى (معاينة)", nameEn: "Mada (Preview)", category: "LOCAL", isTestMode: true, supportedCurrencies: [service.currency] }]);
      return;
    }

    let isMounted = true;
    async function loadSlots() {
      try {
        setLoading(true);
        setLoadError(null);
        const { ok, data } = await fetchBioAvailableSlots(username, service.id, selectedDate);
        if (!ok || !data?.success) {
          if (isMounted) {
            setSlots([]);
            setLoadError(data?.error || t("bio.bookingLoadError"));
          }
          return;
        }
        if (isMounted) {
          const normalized = (data.slots || []).map((s) => ({
            ...(s as unknown as ConsultationSlot),
            startDateTime: new Date(s.startDateTime),
            endDateTime: new Date(s.endDateTime),
          }));
          setSlots(normalized);
          if (data.creatorTimezone || data.timezone) setTimezone(data.creatorTimezone || data.timezone || "");
          if (Array.isArray(data.availableDaysMask)) setAvailableDaysMask(data.availableDaysMask);
          if (Array.isArray(data.blockedDates)) setBlockedDates(data.blockedDates);
          setBlockReason(data.isBlockedDate ? data.blockReason || t("bio.bookingScheduledHoliday") : null);
          setGateways(Array.isArray(data.gateways) ? (data.gateways as PublicGatewayOption[]) : []);
        }
      } catch {
        if (isMounted) {
          setSlots([]);
          setLoadError(t("bio.bookingLoadError"));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    void loadSlots();
    return () => {
      isMounted = false;
    };
  }, [username, service.id, service.durationMinutes, service.currency, selectedDate, isPreview, t]);

  return {
    timezone, dates, selectedDate, setSelectedDate, slots, loading,
    loadError, availableDaysMask, blockedDates, blockReason, gateways,
  };
}
