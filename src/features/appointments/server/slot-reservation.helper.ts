import crypto from "crypto";
import { prisma } from "@/shared/db";
import type { ReserveSlotInput } from "../types/appointments.types";
import { hasBufferedBookingConflict, isWithinCreatorSchedule } from "./appointments.scheduler";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { assertNoGoogleCalendarConflict } from "./calendar-busy.helper";
import { getUtcBoundsForCreatorDate, getZonedDateParts, normalizeTimezone } from "../utils/timezone";
import { calculateCommerceSettlement, resolveCreatorPlanCommissionRate } from "@/features/payments/server";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { createManageTokenPair, generateMeetingUrl } from "./booking-lock.helper";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Pre-flight Google Calendar freeBusy check outside DB transaction lock to avoid holding locks over HTTP. */
export async function assertPreReservationCalendarClear(input: ReserveSlotInput): Promise<void> {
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
}

/** Resolve creator timezone & validate availability rules/exceptions for the requested slot. */
export async function validateScheduleForSlotTx(
  tx: TxClient,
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
  tx: TxClient,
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

/** Persist booking, ledger credit (when immediately confirmed), and transactional outbox event. */
export async function createBookingRecordTx(
  tx: TxClient,
  input: ReserveSlotInput,
  service: { title: string; price: number; currency: string; meetingLocation: string | null; meetingType: string } | null,
  endTime: Date,
  bufferMinutes: number,
  creatorTimezone: string,
  now: Date
) {
  const price = service?.price ?? 0;
  const serviceCurrency = (service?.currency || "SAR").toUpperCase();
  const catalog = await getActiveCurrencyCatalog();
  const isSandboxBooking = Boolean(input.isSandbox);
  const commissionRate = await resolveCreatorPlanCommissionRate(tx, input.creatorId);
  const { platformCommission, gatewayFeeAmount, creatorNetAmount } = calculateCommerceSettlement({
    amount: price,
    commissionRate,
    gatewayFeePercentage: input.gatewayFeePercentage,
    gatewayFeeFixed: input.gatewayFeeFixed,
    gatewayFeeFixedCurrency: input.gatewayFeeFixedCurrency,
    orderCurrency: serviceCurrency,
    specs: catalog.rateMap,
    isSandbox: isSandboxBooking,
  });

  const presentmentCurrency = input.displayCurrency ? input.displayCurrency.trim().toUpperCase() : serviceCurrency;
  const presentmentAmount = convertWithCatalog(price, serviceCurrency, presentmentCurrency, catalog);
  const baseAmount = convertWithCatalog(price, serviceCurrency, catalog.baseCurrency, catalog);
  const fxRateApplied = catalog.numericRateMap[serviceCurrency] || 1.0;

  const bookingStatus = input.status || "CONFIRMED";
  const { rawToken, tokenHash } = createManageTokenPair();
  const meetingUrl = generateMeetingUrl(input.customMeetingUrl ?? service?.meetingLocation, service?.meetingType || "ONLINE");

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
      currency: serviceCurrency,
      amountPaid: price,
      presentmentCurrency,
      presentmentAmount,
      settlementCurrency: serviceCurrency,
      settlementAmount: price,
      baseCurrency: catalog.baseCurrency,
      baseAmount,
      fxRateApplied,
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
}
