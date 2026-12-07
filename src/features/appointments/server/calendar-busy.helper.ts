import { fetchGoogleCalendarBusySlots } from "./google-calendar.service";
import { hasBufferedBookingConflict } from "./appointments.scheduler";
import { getZonedDateParts, normalizeTimezone } from "../utils/timezone";

/** Checks Google Calendar free/busy intervals for the requested slot and throws SLOT_BUSY_CALENDAR on overlap. */
export async function assertNoGoogleCalendarConflict(params: {
  creatorId: string;
  startTime: Date;
  endTime: Date;
  bufferMinutes?: number;
  creatorTimezone?: string | null;
}): Promise<void> {
  const tz = normalizeTimezone(params.creatorTimezone);
  const startDateStr = getZonedDateParts(params.startTime, tz).dateStr;
  const endDateStr = getZonedDateParts(params.endTime, tz).dateStr;
  const datesToQuery = startDateStr === endDateStr ? [startDateStr] : [startDateStr, endDateStr];
  const slotBatches = await Promise.all(
    datesToQuery.map((d) => fetchGoogleCalendarBusySlots(params.creatorId, d, tz).catch(() => []))
  );
  const busySlots = slotBatches.flat();
  if (busySlots.length === 0) return;

  const gcalBookings = busySlots.map((b, idx) => ({
    id: `gcal-${idx}`,
    startTime: new Date(b.start),
    endTime: new Date(b.end),
    status: "CONFIRMED",
    lockedUntil: null,
    bufferMinutes: 0,
  }));

  if (
    hasBufferedBookingConflict(
      params.startTime,
      params.endTime,
      params.bufferMinutes ?? 0,
      gcalBookings
    )
  ) {
    throw new Error("SLOT_BUSY_CALENDAR");
  }
}
