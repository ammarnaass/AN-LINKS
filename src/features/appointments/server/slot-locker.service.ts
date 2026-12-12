import { prisma } from "@/shared/db";
import type { ReserveSlotInput } from "../types/appointments.types";
import { triggerCalendarSyncAsync } from "./calendar-trigger.service";
import { runInBackground } from "@/shared/lib/background-task";
import { acquireCreatorBookingLock } from "./booking-lock.helper";
import {
  assertNoBufferedBookingConflictTx,
  assertPreReservationCalendarClear,
  createBookingRecordTx,
  validateScheduleForSlotTx,
} from "./slot-reservation.helper";

export {
  acquireCreatorBookingLock,
  createManageTokenPair,
  generateMeetingUrl,
  hashManageToken,
  verifyManageToken,
} from "./booking-lock.helper";

/** Atomically lock creator calendar window, check schedule & conflicts, and persist booking. */
export async function reserveSlotAtomic(input: ReserveSlotInput) {
  await assertPreReservationCalendarClear(input);

  const result = await prisma.$transaction(async (tx) => {
    const now = new Date();
    await acquireCreatorBookingLock(tx, input.creatorId);

    const service = tx.consultationService?.findFirst
      ? await tx.consultationService.findFirst({
          where: { id: input.serviceId, creatorId: input.creatorId, isActive: true },
        })
      : null;

    if (!input.skipScheduleCheck && !service) {
      throw new Error("SERVICE_UNAVAILABLE");
    }

    const durationMinutes = service?.durationMinutes ?? 30;
    const bufferMinutes = service?.bufferMinutes ?? 0;
    const endTime = input.endTime || new Date(input.startTime.getTime() + durationMinutes * 60_000);

    const creatorTimezone = await validateScheduleForSlotTx(tx, input, service, durationMinutes, now);
    await assertNoBufferedBookingConflictTx(tx, input.creatorId, creatorTimezone, input.startTime, endTime, bufferMinutes, now);

    return createBookingRecordTx(tx, input, service, endTime, bufferMinutes, creatorTimezone, now);
  });

  if (result.booking?.status === "CONFIRMED") {
    await runInBackground(() => triggerCalendarSyncAsync(input, result.booking));
  }

  return result;
}
