import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { updateCreatorBookingStatus } from "@/features/appointments/server/bookings.service";
import { dispatchBookingSideEffects } from "@/features/appointments/server/booking-notifications.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const url = new URL(req.url);
    const search = (url.searchParams.get("search") || "").trim();
    const statusFilter = (url.searchParams.get("status") || "ALL").toUpperCase();

    const whereClause: Prisma.AppointmentBookingWhereInput = {};
    if (statusFilter !== "ALL") {
      whereClause.status = statusFilter as Prisma.AppointmentBookingWhereInput["status"];
    }
    if (search) {
      whereClause.OR = [
        { clientName: { contains: search, mode: "insensitive" } },
        { clientEmail: { contains: search, mode: "insensitive" } },
        { creator: { username: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [bookings, totalServices, allPaidBookings, currencies] = await Promise.all([
      prisma.appointmentBooking.findMany({
        where: whereClause,
        select: {
          id: true,
          clientName: true,
          clientEmail: true,
          startTime: true,
          endTime: true,
          status: true,
          amountPaid: true,
          platformCommission: true,
          creatorNetAmount: true,
          gatewayCode: true,
          createdAt: true,
          service: { select: { title: true, price: true, currency: true, durationMinutes: true, meetingType: true } },
          creator: { select: { id: true, username: true, profile: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.consultationService.count({ where: { isActive: true } }),
      prisma.appointmentBooking.findMany({
        where: { status: { in: ["CONFIRMED", "COMPLETED"] }, isSandbox: false },
        select: {
          amountPaid: true,
          platformCommission: true,
          status: true,
          service: { select: { price: true, currency: true } },
        },
      }),
      prisma.currencyConfig.findMany({ select: { code: true, exchangeRateToUSD: true } }),
    ]);

    const sarRate = currencies.find((c) => c.code === "SAR")?.exchangeRateToUSD || 3.7508;
    const toSar = (amount: number, currency: string) => {
      const code = (currency || "SAR").toUpperCase();
      if (code === "SAR") return amount;
      const r = currencies.find((c) => c.code === code)?.exchangeRateToUSD;
      if (!r || r <= 0) return code === "USD" ? amount * sarRate : amount;
      return (amount / r) * sarRate;
    };

    let totalGmvSar = 0;
    let totalCommissionSar = 0;
    let completedCount = 0;
    for (const b of allPaidBookings) {
      const cur = b.service?.currency || "SAR";
      const gross = Math.max(0, Number(b.amountPaid) || 0);
      totalGmvSar += toSar(gross, cur);
      totalCommissionSar += toSar(b.platformCommission || 0, cur);
      if (b.status === "COMPLETED") completedCount++;
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalBookings: bookings.length,
        confirmedOrCompleted: allPaidBookings.length,
        completedCount,
        totalServices,
        totalGmvSar: Math.round(totalGmvSar * 100) / 100,
        totalCommissionSar: Math.round(totalCommissionSar * 100) / 100,
      },
      bookings,
    });
  } catch (error) {
    console.error("Admin bookings GET error:", error);
    return NextResponse.json({ success: false, error: t.bookingsFetchErr }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const body = await req.json();
    const { bookingId, action, cancelReason } = body;
    if (!bookingId || action !== "cancel") {
      return NextResponse.json({ success: false, error: t.bookingActionReq }, { status: 400 });
    }

    const row = await prisma.appointmentBooking.findUnique({
      where: { id: bookingId },
      select: {
        creatorId: true,
        service: { select: { title: true, meetingType: true, meetingLocation: true } },
        creator: {
          select: {
            email: true,
            username: true,
            profile: { select: { displayName: true, timezone: true, whatsappAlertsEnabled: true } },
          },
        },
      },
    });
    if (!row) {
      return NextResponse.json({ success: false, error: t.bookingNotFound }, { status: 404 });
    }

    const updated = await updateCreatorBookingStatus(
      row.creatorId,
      bookingId,
      "CANCELLED",
      cancelReason || "Cancelled by administrator"
    );

    if (updated?.clientEmail) {
      await dispatchBookingSideEffects({
        kind: "cancelled",
        bookingId: updated.id,
        clientName: updated.clientName,
        clientEmail: updated.clientEmail,
        clientPhone: updated.clientPhone,
        whatsappEnabled: Boolean(row.creator?.profile?.whatsappAlertsEnabled),
        creatorEmail: row.creator?.email,
        creatorName: row.creator?.profile?.displayName || row.creator?.username || "Creator",
        serviceTitle: row.service?.title || "Consultation",
        meetingType: row.service?.meetingType || "ONLINE",
        meetingUrl: updated.meetingUrl,
        meetingLocation: row.service?.meetingLocation,
        startTime: updated.startTime,
        endTime: updated.endTime,
        creatorTimezone: row.creator?.profile?.timezone || "Asia/Riyadh",
      }).catch((err) => console.error("Admin cancel booking notification failed:", err));
    }

    return NextResponse.json({ success: true, booking: updated });
  } catch (error) {
    const msg = error instanceof Error ? error.message : t.bookingUpdateErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
