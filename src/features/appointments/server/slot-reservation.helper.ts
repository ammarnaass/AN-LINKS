import crypto from "crypto";
import type { ReserveSlotInput } from "../types/appointments.types";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { calculateCommerceSettlement, resolveCreatorPlanCommissionRate } from "@/features/payments/server";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { createManageTokenPair, generateMeetingUrl } from "./booking-lock.helper";
import {
  assertNoBufferedBookingConflictTx,
  assertPreReservationCalendarClear,
  validateScheduleForSlotTx,
  type BookingTxClient,
} from "./slot-reservation.checks.helper";

export {
  assertPreReservationCalendarClear,
  validateScheduleForSlotTx,
  assertNoBufferedBookingConflictTx,
};

/** Persist booking, ledger credit (when immediately confirmed), and transactional outbox event. */
export async function createBookingRecordTx(
  tx: BookingTxClient,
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
