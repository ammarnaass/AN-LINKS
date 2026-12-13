import { prisma } from "@/shared/db";
import { getUtcBoundsForCreatorDate, isValidCalendarDateStr, normalizeTimezone } from "../utils/timezone";
import { calculateAvailableSlots } from "./appointments.scheduler";
import { fetchGoogleCalendarBusySlots } from "./google-calendar.service";

/** Fetch creator availability, active bookings, Google Calendar conflicts, and enabled payment gateways for a date. */
export async function getPublicBookingSlots(params: {
  username: string;
  serviceId: string | null;
  dateStr: string | null;
  copy: { accountUnavailable: string; slotsParamsReq: string; serviceMissing: string };
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { username, serviceId, dateStr, copy } = params;
  const cleanUsername = username.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    include: { profile: { select: { isPublished: true, timezone: true } } },
  });
  if (!user || user.isSuspended || !user.profile?.isPublished) {
    return { status: 404, body: { success: false, error: copy.accountUnavailable } };
  }

  const creatorTimezone = normalizeTimezone(user.profile.timezone);
  if (!serviceId || !dateStr || !isValidCalendarDateStr(dateStr)) {
    return { status: 400, body: { success: false, error: copy.slotsParamsReq } };
  }

  const service = await prisma.consultationService.findFirst({
    where: { id: serviceId, creatorId: user.id, isActive: true },
  });
  if (!service) {
    return { status: 404, body: { success: false, error: copy.serviceMissing } };
  }

  const { dayStartUtc, dayEndUtc, dayOfWeek } = getUtcBoundsForCreatorDate(dateStr, creatorTimezone);
  const [allRules, exceptions, existingBookings, gcalBusySlots, gateways] = await Promise.all([
    prisma.availabilityRule.findMany({
      where: { creatorId: user.id },
      select: { dayOfWeek: true, startTime: true, endTime: true, slotMinutes: true, isActive: true },
    }),
    prisma.availabilityException.findMany({
      where: { creatorId: user.id },
      select: { date: true, reason: true },
    }),
    prisma.appointmentBooking.findMany({
      where: {
        creatorId: user.id,
        startTime: { lt: new Date(dayEndUtc.getTime() + 12 * 3600_000) },
        endTime: { gt: new Date(dayStartUtc.getTime() - 4 * 3600_000) },
      },
      select: { id: true, startTime: true, endTime: true, status: true, lockedUntil: true, bufferMinutes: true },
    }),
    fetchGoogleCalendarBusySlots(user.id, dateStr, creatorTimezone).catch(() => []),
    service.price > 0
      ? prisma.paymentGateway.findMany({
          where: { isEnabled: true, supportedCurrencies: { has: service.currency } },
          orderBy: { sortOrder: "asc" },
          select: { code: true, nameAr: true, nameEn: true, category: true, isTestMode: true, supportedCurrencies: true },
        })
      : Promise.resolve([]),
  ]);

  const mergedBookings = [
    ...existingBookings,
    ...gcalBusySlots.map((b, idx) => ({
      id: `gcal-${idx}`,
      startTime: new Date(b.start),
      endTime: new Date(b.end),
      status: "CONFIRMED" as const,
      lockedUntil: null,
      bufferMinutes: 0,
    })),
  ];

  const activeRule = allRules.find((r) => r.dayOfWeek === dayOfWeek && r.isActive);
  const matchedException = exceptions.find((ex) => ex.date === dateStr);
  const availableDaysMask = allRules.filter((r) => r.isActive).map((r) => r.dayOfWeek);
  const blockedDates = exceptions.map((ex) => ex.date);

  const slots =
    activeRule && !matchedException
      ? calculateAvailableSlots({
          date: dayStartUtc,
          dateStr,
          creatorTimezone,
          rule: activeRule,
          existingBookings: mergedBookings,
          durationMinutes: service.durationMinutes,
          bufferMinutes: service.bufferMinutes,
        })
      : [];

  return {
    status: 200,
    body: {
      success: true,
      slots,
      creatorTimezone,
      timezone: creatorTimezone,
      isBlockedDate: Boolean(matchedException),
      blockReason: matchedException?.reason || null,
      availableDaysMask,
      blockedDates,
      gateways,
    },
  };
}
