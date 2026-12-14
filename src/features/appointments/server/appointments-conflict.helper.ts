import type { ExistingBookingStub } from "../types/appointments.types";

export const DEFAULT_MIN_NOTICE_MINUTES = 120; // 2 hours notice
export const DEFAULT_MAX_ADVANCE_DAYS = 30;

export function isSlotOverlapping(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date
): boolean {
  return startA.getTime() < endB.getTime() && endA.getTime() > startB.getTime();
}

export function hasBufferedBookingConflict(
  candidateStart: Date,
  candidateEnd: Date,
  candidateBufferMinutes: number,
  existingBookings: ExistingBookingStub[],
  now = new Date(),
  excludeBookingId?: string
): boolean {
  const candidateBufMs = Math.max(0, candidateBufferMinutes) * 60_000;

  return existingBookings.some((b) => {
    if (excludeBookingId && b.id === excludeBookingId) return false;

    const isActiveBooking =
      b.status === "CONFIRMED" ||
      b.status === "COMPLETED" ||
      (b.status === "PENDING_PAYMENT" &&
        b.lockedUntil &&
        b.lockedUntil.getTime() > now.getTime());

    if (!isActiveBooking) return false;

    const existingBufMs = Math.max(0, b.bufferMinutes ?? 0) * 60_000;
    const bufferedStartA = candidateStart.getTime();
    const bufferedEndA = candidateEnd.getTime() + candidateBufMs;
    const bufferedStartB = b.startTime.getTime();
    const bufferedEndB = b.endTime.getTime() + existingBufMs;

    return bufferedStartA < bufferedEndB && bufferedEndA > bufferedStartB;
  });
}

export function parseMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}
