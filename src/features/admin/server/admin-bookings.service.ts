import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { dispatchBookingSideEffects, updateCreatorBookingStatus } from "@/features/appointments/server";

/** List admin bookings with multi-currency SAR GMV/commission summary. */
export async function listAdminBookingsOverview(search: string, statusFilter: string) {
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

  const [bookings, totalServices, allPaidBookings, catalog] = await Promise.all([
    prisma.appointmentBooking.findMany({
      where: whereClause,
      select: {
        id: true,
        clientName: true,
        clientEmail: true,
        startTime: true,
        endTime: true,
        status: true,
        currency: true,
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
        currency: true,
        amountPaid: true,
        platformCommission: true,
        status: true,
        service: { select: { price: true, currency: true } },
      },
    }),
    getActiveCurrencyCatalog(),
  ]);

  const reportingCurrency = catalog.baseCurrency;
  let totalGmvBase = 0;
  let totalCommissionBase = 0;
  let completedCount = 0;
  for (const b of allPaidBookings) {
    const cur = b.currency || b.service?.currency || "SAR";
    const gross = Math.max(0, Number(b.amountPaid) || 0);
    totalGmvBase += convertWithCatalog(gross, cur, reportingCurrency, catalog);
    totalCommissionBase += convertWithCatalog(b.platformCommission || 0, cur, reportingCurrency, catalog);
    if (b.status === "COMPLETED") completedCount++;
  }

  return {
    stats: {
      totalBookings: bookings.length,
      confirmedOrCompleted: allPaidBookings.length,
      completedCount,
      totalServices,
      reportingCurrency,
      totalGmvSar: roundMoney(totalGmvBase, reportingCurrency),
      totalCommissionSar: roundMoney(totalCommissionBase, reportingCurrency),
    },
    bookings,
  };
}

/** Cancel a creator booking by admin and trigger client/creator notifications. */
export async function cancelBookingAsAdmin(bookingId: string, cancelReason?: string) {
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
  if (!row) return null;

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

  return updated;
}
