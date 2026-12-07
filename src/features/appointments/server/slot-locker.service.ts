import crypto from "crypto";
import { prisma } from "@/shared/db";
import { ReserveSlotInput } from "../types/appointments.types";
import {
  hasBufferedBookingConflict,
  isWithinCreatorSchedule,
} from "./appointments.scheduler";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { triggerCalendarSyncAsync } from "./calendar-trigger.service";
import { assertNoGoogleCalendarConflict } from "./calendar-busy.helper";
import { runInBackground } from "@/shared/lib/background-task";
import {
  getUtcBoundsForCreatorDate,
  getZonedDateParts,
  normalizeTimezone,
} from "../utils/timezone";
import {
  calculateCommerceSettlement,
  resolveCreatorPlanCommissionRate,
} from "@/features/payments/services/settlement.service";
import {
  acquireCreatorBookingLock,
  createManageTokenPair,
  generateMeetingUrl,
} from "./booking-lock.helper";

export {
  acquireCreatorBookingLock,
  createManageTokenPair,
  generateMeetingUrl,
  hashManageToken,
  verifyManageToken,
} from "./booking-lock.helper";

export async function reserveSlotAtomic(input: ReserveSlotInput) {
  const preService =
    typeof prisma.consultationService?.findFirst === "function"
      ? await prisma.consultationService
          .findFirst({ where: { id: input.serviceId, creatorId: input.creatorId, isActive: true }, select: { durationMinutes: true, bufferMinutes: true } })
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
    const endTime =
      input.endTime || new Date(input.startTime.getTime() + durationMinutes * 60_000);

    const creatorProfile = tx.profile?.findUnique
      ? await tx.profile.findUnique({
          where: { userId: input.creatorId },
          select: { timezone: true },
        })
      : null;
    const creatorTimezone = normalizeTimezone(creatorProfile?.timezone);

    if (!input.skipScheduleCheck && service) {
      const slotParts = getZonedDateParts(input.startTime, creatorTimezone);
      const [rule, exception] = await Promise.all([
        tx.availabilityRule.findFirst({
          where: {
            creatorId: input.creatorId,
            dayOfWeek: slotParts.dayOfWeek,
            isActive: true,
          },
        }),
        tx.availabilityException.findFirst({
          where: { creatorId: input.creatorId, date: slotParts.dateStr },
        }),
      ]);

      const check = isWithinCreatorSchedule({
        startTime: input.startTime,
        durationMinutes,
        creatorTimezone,
        rule: rule || null,
        isBlockedDate: Boolean(exception),
        now,
      });

      if (!check.ok) {
        throw new Error(check.error || "OUTSIDE_SCHEDULE");
      }
    }

    const slotDay = getZonedDateParts(input.startTime, creatorTimezone).dateStr;
    const { dayStartUtc, dayEndUtc } = getUtcBoundsForCreatorDate(slotDay, creatorTimezone);
    const windowStart = new Date(dayStartUtc.getTime() - 4 * 3600_000);
    const windowEnd = new Date(dayEndUtc.getTime() + 12 * 3600_000);

    const existingBookings = tx.appointmentBooking?.findMany
      ? await tx.appointmentBooking.findMany({
          where: {
            creatorId: input.creatorId,
            startTime: { lt: windowEnd },
            endTime: { gt: windowStart },
          },
          select: {
            id: true,
            startTime: true,
            endTime: true,
            status: true,
            lockedUntil: true,
            bufferMinutes: true,
          },
        })
      : [];

    if (existingBookings.length > 0) {
      const hasConflict = hasBufferedBookingConflict(
        input.startTime,
        endTime,
        bufferMinutes,
        existingBookings,
        now
      );
      if (hasConflict) {
        throw new Error("SLOT_ALREADY_RESERVED");
      }
    } else if (tx.appointmentBooking?.findFirst) {
      const conflict = await tx.appointmentBooking.findFirst({
        where: {
          creatorId: input.creatorId,
          startTime: { lt: endTime },
          endTime: { gt: input.startTime },
          OR: [
            { status: "CONFIRMED" },
            { status: "PENDING_PAYMENT", lockedUntil: { gt: now } },
          ],
        },
      });
      if (conflict) throw new Error("SLOT_ALREADY_RESERVED");
    }

    const price = service?.price ?? 0;
    const isSandboxBooking = Boolean(input.isSandbox);
    const commissionRate = await resolveCreatorPlanCommissionRate(tx, input.creatorId);
    const { platformCommission, gatewayFeeAmount, creatorNetAmount } = calculateCommerceSettlement({
      amount: price,
      commissionRate,
      gatewayFeePercentage: input.gatewayFeePercentage,
      gatewayFeeFixed: input.gatewayFeeFixed,
      isSandbox: isSandboxBooking,
    });

    const bookingStatus = input.status || "CONFIRMED";
    const { rawToken, tokenHash } = createManageTokenPair();
    const meetingUrl = generateMeetingUrl(
      input.customMeetingUrl ?? service?.meetingLocation,
      service?.meetingType || "ONLINE"
    );

    const booking = await tx.appointmentBooking.create({
      data: {
        serviceId: input.serviceId,
        creatorId: input.creatorId,
        clientName: input.clientName.trim(),
        clientEmail: input.clientEmail.trim().toLowerCase(),
        clientPhone: input.clientPhone?.trim() || null,
        clientNotes: input.clientNotes?.trim() || null,
        clientTimezone: input.clientTimezone || creatorTimezone,
        startTime: input.startTime,
        endTime,
        status: bookingStatus,
        lockedUntil: bookingStatus === "PENDING_PAYMENT" ? (input.lockedUntil || new Date(now.getTime() + 15 * 60_000)) : null,
        paymentId: input.paymentId || (price > 0 ? `pay_${crypto.randomUUID()}` : null),
        clientReferenceId: input.clientReferenceId || input.paymentId || null,
        gatewayCode: input.gatewayCode || (price > 0 ? "mada" : "free"),
        isSandbox: isSandboxBooking,
        amountPaid: price,
        platformCommission,
        gatewayFeeAmount,
        creatorNetAmount,
        bufferMinutes,
        manageTokenHash: tokenHash,
        meetingUrl,
        ...(input.preferredLocale ? { preferredLocale: input.preferredLocale } : {}),
        ...(input.affiliateCode ? { affiliateCode: input.affiliateCode } : {}),
      },
    });

    if (bookingStatus === "CONFIRMED") {
      if (typeof tx.creatorLedgerEntry?.upsert === "function" && !isSandboxBooking && creatorNetAmount > 0) {
        await tx.creatorLedgerEntry.upsert({
          where: { idempotencyKey: `booking:${booking.id}` },
          update: {},
          create: {
            userId: input.creatorId,
            type: "CREDIT",
            sourceType: "APPOINTMENT",
            sourceId: booking.id,
            amount: creatorNetAmount,
            currency: service?.currency || "SAR",
            description: `حجز استشارة: ${service?.title || booking.serviceId}`,
            idempotencyKey: `booking:${booking.id}`,
          },
        });
      }
      await enqueueBookingWebhookTx(tx, input.creatorId, "booking.confirmed", {
        bookingId: booking.id,
        serviceId: booking.serviceId,
        clientName: booking.clientName,
        clientEmail: booking.clientEmail,
        startTime: booking.startTime,
        endTime: booking.endTime,
        amountPaid: price,
        currency: service?.currency || "SAR",
        meetingUrl,
      });
    }

    return { booking, manageToken: rawToken, creatorTimezone };
  });

  if (result.booking?.status === "CONFIRMED") {
    await runInBackground(() => triggerCalendarSyncAsync(input, result.booking));
  }

  return result;
}
