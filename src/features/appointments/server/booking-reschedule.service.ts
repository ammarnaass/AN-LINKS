import { prisma } from "@/shared/db";
import {
  acquireCreatorBookingLock,
  verifyBookingOrHashManageToken,
} from "./booking-lock.helper";
import {
  hasBufferedBookingConflict,
  isWithinCreatorSchedule,
  DEFAULT_MIN_NOTICE_MINUTES,
} from "./appointments.scheduler";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { triggerCalendarUpdateAsync } from "./calendar-trigger.service";
import { assertNoGoogleCalendarConflict } from "./calendar-busy.helper";
import { runInBackground } from "@/shared/lib/background-task";
import {
  getUtcBoundsForCreatorDate,
  getZonedDateParts,
  normalizeTimezone,
} from "../utils/timezone";

/** Atomically reschedule a confirmed booking while enforcing notice, calendar conflicts, and advisory locks. */
export async function rescheduleBookingAtomic(
  bookingId: string,
  rawToken: string,
  newStartTime: Date
) {
  if (typeof prisma.appointmentBooking?.findUnique === "function") {
    const pre = await prisma.appointmentBooking
      .findUnique({
        where: { id: bookingId },
        select: { creatorId: true, bufferMinutes: true, service: { select: { durationMinutes: true } } },
      })
      .catch(() => null);
    if (pre) {
      const preProfile = typeof prisma.profile?.findUnique === "function"
        ? await prisma.profile.findUnique({ where: { userId: pre.creatorId }, select: { timezone: true } }).catch(() => null)
        : null;
      const preEnd = new Date(newStartTime.getTime() + (pre.service?.durationMinutes ?? 30) * 60_000);
      await assertNoGoogleCalendarConflict({
        creatorId: pre.creatorId,
        startTime: newStartTime,
        endTime: preEnd,
        bufferMinutes: pre.bufferMinutes,
        creatorTimezone: preProfile?.timezone,
      });
    }
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const existing = await tx.appointmentBooking.findUnique({
      where: { id: bookingId },
      include: { service: true },
    });

    if (!existing) throw new Error("BOOKING_NOT_FOUND");
    if (!verifyBookingOrHashManageToken(rawToken, existing.manageTokenHash, existing)) {
      throw new Error("UNAUTHORIZED_TOKEN");
    }
    if (existing.status !== "CONFIRMED") {
      throw new Error("INVALID_BOOKING_STATE");
    }
    if (existing.startTime.getTime() <= now.getTime() + DEFAULT_MIN_NOTICE_MINUTES * 60_000) {
      throw new Error("NOTICE_WINDOW_PASSED");
    }

    await acquireCreatorBookingLock(tx, existing.creatorId);

    const profile = await tx.profile.findUnique({
      where: { userId: existing.creatorId },
      select: { timezone: true },
    });
    const creatorTimezone = normalizeTimezone(profile?.timezone);
    const slotParts = getZonedDateParts(newStartTime, creatorTimezone);

    const [rule, exception] = await Promise.all([
      tx.availabilityRule.findFirst({
        where: { creatorId: existing.creatorId, dayOfWeek: slotParts.dayOfWeek, isActive: true },
      }),
      tx.availabilityException.findFirst({
        where: { creatorId: existing.creatorId, date: slotParts.dateStr },
      }),
    ]);

    const duration = existing.service.durationMinutes;
    const scheduleOk = isWithinCreatorSchedule({
      startTime: newStartTime,
      durationMinutes: duration,
      creatorTimezone,
      rule: rule || null,
      isBlockedDate: Boolean(exception),
      now,
    });
    if (!scheduleOk.ok) throw new Error(scheduleOk.error || "OUTSIDE_SCHEDULE");

    const newEndTime = new Date(newStartTime.getTime() + duration * 60_000);
    const { dayStartUtc, dayEndUtc } = getUtcBoundsForCreatorDate(slotParts.dateStr, creatorTimezone);
    const overlaps = await tx.appointmentBooking.findMany({
      where: {
        creatorId: existing.creatorId,
        startTime: { lt: new Date(dayEndUtc.getTime() + 12 * 3600_000) },
        endTime: { gt: new Date(dayStartUtc.getTime() - 4 * 3600_000) },
      },
      select: { id: true, startTime: true, endTime: true, status: true, lockedUntil: true, bufferMinutes: true },
    });

    if (
      hasBufferedBookingConflict(
        newStartTime,
        newEndTime,
        existing.bufferMinutes,
        overlaps,
        now,
        existing.id
      )
    ) {
      throw new Error("SLOT_ALREADY_RESERVED");
    }

    const updated = await tx.appointmentBooking.update({
      where: { id: existing.id },
      data: {
        startTime: newStartTime,
        endTime: newEndTime,
        rescheduleCount: { increment: 1 },
      },
      include: { service: true },
    });

    await enqueueBookingWebhookTx(tx, existing.creatorId, "booking.rescheduled", {
      bookingId: updated.id,
      clientName: updated.clientName,
      startTime: updated.startTime,
      endTime: updated.endTime,
      rescheduleCount: updated.rescheduleCount,
    });

    return { booking: updated, creatorTimezone };
  });

  if (txResult.booking.googleCalendarEventId) {
    await runInBackground(() => triggerCalendarUpdateAsync?.(txResult.booking, txResult.creatorTimezone));
  }
  return txResult;
}
