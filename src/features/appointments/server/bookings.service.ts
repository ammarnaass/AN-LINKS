import { prisma } from "@/shared/db";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import { BookingOverviewStats } from "../types/appointments.types";
import {
  acquireCreatorBookingLock,
  claimConfirmedBookingForRefundTx,
  finalizePaidBookingCancelWithRefund,
} from "./booking-lock.helper";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { triggerCalendarDeleteAsync } from "./calendar-trigger.service";
import { runInBackground } from "@/shared/lib/background-task";

export async function getCreatorBookingsOverview(creatorId: string) {
  const now = new Date();

  const [bookings, services, currencies] = await Promise.all([
    prisma.appointmentBooking.findMany({
      where: {
        creatorId,
        NOT: {
          status: "PENDING_PAYMENT",
          lockedUntil: { lte: now },
        },
      },
      select: {
        id: true,
        serviceId: true,
        clientName: true,
        clientEmail: true,
        clientPhone: true,
        clientNotes: true,
        clientTimezone: true,
        startTime: true,
        endTime: true,
        status: true,
        isSandbox: true,
        amountPaid: true,
        platformCommission: true,
        creatorNetAmount: true,
        gatewayCode: true,
        meetingUrl: true,
        cancelReason: true,
        rescheduleCount: true,
        createdAt: true,
        service: {
          select: {
            title: true,
            price: true,
            currency: true,
            durationMinutes: true,
            meetingType: true,
            meetingLocation: true,
          },
        },
      },
      orderBy: { startTime: "desc" },
      take: 100,
    }),
    prisma.consultationService.findMany({
      where: { creatorId },
      select: { currency: true },
    }),
    typeof prisma.currencyConfig?.findMany === "function"
      ? Promise.resolve(prisma.currencyConfig.findMany({ select: { code: true, exchangeRateToUSD: true } })).catch(() => [])
      : Promise.resolve([]),
  ]);

  const defaultCurrency = (services[0]?.currency || "SAR").toUpperCase();
  const rateFor = (code: string) => {
    const dbRate = Array.isArray(currencies)
      ? currencies.find((c) => c.code?.toUpperCase() === code)?.exchangeRateToUSD
      : undefined;
    return dbRate && dbRate > 0 ? dbRate : FALLBACK_RATES_TO_USD[code];
  };
  const toDefaultCurrency = (val: number, srcCurrency?: string | null) => {
    const src = (srcCurrency || defaultCurrency).toUpperCase();
    if (src === defaultCurrency || val === 0) return val;
    const srcRate = rateFor(src);
    const dstRate = rateFor(defaultCurrency);
    return srcRate && dstRate ? (val / srcRate) * dstRate : val;
  };
  let upcomingConfirmed = 0;
  let completedBookings = 0;
  let totalRevenue = 0;
  let netRevenue = 0;

  for (const b of bookings) {
    if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
      if (b.status === "COMPLETED" || b.startTime <= now) {
        completedBookings++;
      } else {
        upcomingConfirmed++;
      }
      if ((b as { isSandbox?: boolean }).isSandbox) {
        continue;
      }
      const gross = toDefaultCurrency(Math.max(0, Number(b.amountPaid) || 0), b.service?.currency);
      const net = b.amountPaid > 0 ? toDefaultCurrency(Math.max(0, Number(b.creatorNetAmount) || 0), b.service?.currency) : 0;
      totalRevenue += gross;
      netRevenue += net;
    }
  }

  const stats: BookingOverviewStats = {
    totalBookings: bookings.length,
    upcomingConfirmed,
    completedBookings,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    netRevenue: Math.round(netRevenue * 100) / 100,
    currency: defaultCurrency,
  };

  return { bookings, stats };
}

export async function updateCreatorBookingStatus(
  creatorId: string,
  bookingId: string,
  nextStatus: "COMPLETED" | "CANCELLED",
  cancelReason?: string
) {
  const reasonText = cancelReason?.trim() || "تم الإلغاء من قبل مقدم الاستشارة";
  const tx1 = await prisma.$transaction(async (tx) => {
    await acquireCreatorBookingLock(tx, creatorId);
    const booking = await tx.appointmentBooking.findFirst({
      where: { id: bookingId, creatorId },
      include: { service: true },
    });
    if (!booking) throw new Error("BOOKING_NOT_FOUND");
    if (booking.status === "CANCELLED") throw new Error("ALREADY_CANCELLED");
    if (booking.status === "COMPLETED") throw new Error("ALREADY_COMPLETED");
    if (nextStatus === "COMPLETED" && booking.status !== "CONFIRMED") {
      throw new Error("INVALID_TRANSITION: لا يمكن إتمام موعد غير مؤكد");
    }

    if (nextStatus === "CANCELLED" && booking.status === "CONFIRMED" && !booking.isSandbox && booking.amountPaid > 0) {
      await claimConfirmedBookingForRefundTx(tx, booking.id);
      return { needsRefund: true as const, booking };
    }

    const updated = await tx.appointmentBooking.update({
      where: { id: booking.id },
      data: {
        status: nextStatus,
        lockedUntil: null,
        ...(nextStatus === "CANCELLED" ? { cancelReason: reasonText } : {}),
      },
      include: { service: true },
    });
    if (nextStatus === "CANCELLED") {
      await enqueueBookingWebhookTx(tx, creatorId, "booking.cancelled", {
        bookingId: updated.id,
        clientName: updated.clientName,
        cancelReason: updated.cancelReason,
      });
    }
    return { needsRefund: false as const, booking: updated };
  });

  const result = tx1.needsRefund
    ? await finalizePaidBookingCancelWithRefund(tx1.booking, reasonText)
    : tx1.booking;

  if (nextStatus === "CANCELLED" && result.googleCalendarEventId) {
    await runInBackground(() => triggerCalendarDeleteAsync?.(result));
  }
  return result;
}
