import { prisma } from "@/shared/db";
import type { ReserveSlotInput } from "../types/appointments.types";
import { hasBufferedBookingConflict, isWithinCreatorSchedule } from "./appointments.scheduler";
import { assertNoGoogleCalendarConflict } from "./calendar-busy.helper";
import { getUtcBoundsForCreatorDate, getZonedDateParts, normalizeTimezone } from "../utils/timezone";

export type BookingTxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Pre-flight Google Calendar freeBusy check outside DB transaction lock to avoid holding locks over HTTP. */
export async function assertPreReservationCalendarClear(input: ReserveSlotInput): Promise<void> {
  const preService =
    typeof prisma.consultationService?.findFirst === "function"
      ? await prisma.consultationService
          .findFirst({
            where: { id: input.serviceId, creatorId: input.creatorId, isActive: true },
            select: { durationMinutes: true, bufferMinutes: true },
          })
          .catch(() => null)
      : null;
  const preProfile =
    typeof prisma.profile?.findUnique === "function"
      ? await prisma.profile.findUnique({ where: { userId: input.creatorId }, select: { timezone: true } }).catch(() => null)
      : null;
  const preEnd = input.endTime || new Date(input.startTime.getTime() + (preService?.durationMinutes ?? 30) * 60_000);
  await assertNoGoogleCalendarConflict({
    creatorId: input.creatorId,
    startTime: input.startTime,
    endTime: preEnd,
    bufferMinutes: preService?.bufferMinutes ?? 0,
    creatorTimezone: preProfile?.timezone,
  });
}

/** Resolve creator timezone & validate availability rules/exceptions for the requested slot. */
export async function validateScheduleForSlotTx(
  tx: BookingTxClient,
  input: ReserveSlotInput,
  service: { durationMinutes: number } | null,
  durationMinutes: number,
  now: Date
): Promise<string> {
  const creatorProfile = tx.profile?.findUnique
    ? await tx.profile.findUnique({ where: { userId: input.creatorId }, select: { timezone: true } })
    : null;
  const creatorTimezone = normalizeTimezone(creatorProfile?.timezone);

  if (!input.skipScheduleCheck && service) {
    const slotParts = getZonedDateParts(input.startTime, creatorTimezone);
    const [rule, exception] = await Promise.all([
      tx.availabilityRule.findFirst({ where: { creatorId: input.creatorId, dayOfWeek: slotParts.dayOfWeek, isActive: true } }),
      tx.availabilityException.findFirst({ where: { creatorId: input.creatorId, date: slotParts.dateStr } }),
    ]);
    const check = isWithinCreatorSchedule({
      startTime: input.startTime,
      durationMinutes,
      creatorTimezone,
      rule: rule || null,
      isBlockedDate: Boolean(exception),
      now,
    });
    if (!check.ok) throw new Error(check.error || "OUTSIDE_SCHEDULE");
  }
  return creatorTimezone;
}

/** Verify no active CONFIRMED or unexpired PENDING_PAYMENT booking conflicts with buffered slot window. */
export async function assertNoBufferedBookingConflictTx(
  tx: BookingTxClient,
  creatorId: string,
  creatorTimezone: string,
  startTime: Date,
  endTime: Date,
  bufferMinutes: number,
  now: Date
): Promise<void> {
  const slotDay = getZonedDateParts(startTime, creatorTimezone).dateStr;
  const { dayStartUtc, dayEndUtc } = getUtcBoundsForCreatorDate(slotDay, creatorTimezone);
  const windowStart = new Date(dayStartUtc.getTime() - 4 * 3600_000);
  const windowEnd = new Date(dayEndUtc.getTime() + 12 * 3600_000);

  const existingBookings = tx.appointmentBooking?.findMany
    ? await tx.appointmentBooking.findMany({
        where: { creatorId, startTime: { lt: windowEnd }, endTime: { gt: windowStart } },
        select: { id: true, startTime: true, endTime: true, status: true, lockedUntil: true, bufferMinutes: true },
      })
    : [];

  if (existingBookings.length > 0) {
    if (hasBufferedBookingConflict(startTime, endTime, bufferMinutes, existingBookings, now)) {
      throw new Error("SLOT_ALREADY_RESERVED");
    }
    return;
  }

  if (tx.appointmentBooking?.findFirst) {
    const conflict = await tx.appointmentBooking.findFirst({
      where: {
        creatorId,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
        OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", lockedUntil: { gt: now } }],
      },
    });
    if (conflict) throw new Error("SLOT_ALREADY_RESERVED");
  }
}
