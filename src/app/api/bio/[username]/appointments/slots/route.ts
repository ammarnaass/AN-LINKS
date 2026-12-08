import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getUtcBoundsForCreatorDate,
  isValidCalendarDateStr,
  normalizeTimezone,
} from "@/features/appointments";
import { calculateAvailableSlots } from "@/features/appointments/server";
import { fetchGoogleCalendarBusySlots } from "@/features/appointments/server/google-calendar.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-slots", {
    maxAttempts: 45,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { username } = await params;
    const cleanUsername = username.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
      include: { profile: { select: { isPublished: true, timezone: true } } },
    });

    if (!user || user.isSuspended || !user.profile?.isPublished) {
      return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
    }

    const creatorTimezone = normalizeTimezone(user.profile.timezone);
    const { searchParams } = new URL(req.url);
    const serviceId = searchParams.get("serviceId");
    const dateStr = searchParams.get("date");

    if (!serviceId || !dateStr || !isValidCalendarDateStr(dateStr)) {
      return NextResponse.json(
        { success: false, error: t.slotsParamsReq },
        { status: 400 }
      );
    }

    const service = await prisma.consultationService.findFirst({
      where: { id: serviceId, creatorId: user.id, isActive: true },
    });
    if (!service) {
      return NextResponse.json({ success: false, error: t.serviceMissing }, { status: 404 });
    }

    const { dayStartUtc, dayEndUtc, dayOfWeek } = getUtcBoundsForCreatorDate(
      dateStr,
      creatorTimezone
    );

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
        select: {
          id: true,
          startTime: true,
          endTime: true,
          status: true,
          lockedUntil: true,
          bufferMinutes: true,
        },
      }),
      fetchGoogleCalendarBusySlots(user.id, dateStr, creatorTimezone).catch(() => []),
      service.price > 0
        ? prisma.paymentGateway.findMany({
            where: {
              isEnabled: true,
              supportedCurrencies: { has: service.currency },
            },
            orderBy: { sortOrder: "asc" },
            select: {
              code: true,
              nameAr: true,
              nameEn: true,
              category: true,
              isTestMode: true,
              supportedCurrencies: true,
            },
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

    const slots = activeRule && !matchedException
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

    return NextResponse.json({
      success: true,
      slots,
      creatorTimezone,
      timezone: creatorTimezone,
      isBlockedDate: Boolean(matchedException),
      blockReason: matchedException?.reason || null,
      availableDaysMask,
      blockedDates,
      gateways,
    });
  } catch (error) {
    console.error("Calculate slots error:", error);
    return NextResponse.json(
      { success: false, error: t.slotsFetchErr },
      { status: 500 }
    );
  }
}
