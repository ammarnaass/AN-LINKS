import type {
  findActiveCreatorServiceForBooking,
  findPublishedCreatorForBooking,
} from "./booking-queries.service";
import type { reserveSlotAtomic } from "./slot-locker.service";
import { dispatchBookingSideEffects } from "./booking-notifications.service";
import { notifyNewBooking } from "@/features/notifications/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server";
import { runInBackground } from "@/shared/lib/background-task";

/** Run post-confirmation notifications, CRM upsert, affiliate attribution, and booking side effects. */
export async function dispatchConfirmedGuestEffects(params: {
  userId: string;
  booking: Awaited<ReturnType<typeof reserveSlotAtomic>>["booking"];
  service: NonNullable<Awaited<ReturnType<typeof findActiveCreatorServiceForBooking>>>;
  user: NonNullable<Awaited<ReturnType<typeof findPublishedCreatorForBooking>>>;
  isSandbox: boolean;
  eligibleRefCode: string | null;
  manageToken: string;
  creatorTimezone: string;
  reqLocale: string;
}) {
  const { userId, booking, service, user, isSandbox, eligibleRefCode, manageToken, creatorTimezone, reqLocale } = params;
  await runInBackground(() => notifyNewBooking(userId, { clientName: booking.clientName, serviceTitle: service.title, bookingId: booking.id }));
  await runInBackground(() =>
    upsertAudienceCustomer({
      creatorId: userId,
      email: booking.clientEmail,
      name: booking.clientName,
      phone: booking.clientPhone,
      tag: "حجز-موعد",
      orderAmount: isSandbox ? 0 : booking.amountPaid,
      currency: service.currency,
      isBooking: true,
    })
  );
  if (eligibleRefCode && (booking.amountPaid ?? service.price) > 0) {
    await runInBackground(() =>
      recordAffiliateConversionIfAttributed({
        bookingId: booking.id,
        creatorId: userId,
        grossAmount: booking.amountPaid ?? service.price,
        currency: service.currency || "SAR",
        refCode: eligibleRefCode,
        buyerEmail: booking.clientEmail,
      })
    );
  }
  await dispatchBookingSideEffects({
    kind: "confirmed",
    bookingId: booking.id,
    manageToken,
    clientName: booking.clientName,
    clientEmail: booking.clientEmail,
    clientPhone: booking.clientPhone,
    whatsappEnabled: Boolean(user.profile?.whatsappAlertsEnabled),
    creatorEmail: user.email,
    creatorName: user.profile?.displayName || user.username,
    serviceTitle: service.title,
    meetingType: service.meetingType,
    meetingUrl: booking.meetingUrl,
    meetingLocation: service.meetingLocation,
    startTime: booking.startTime,
    endTime: booking.endTime,
    creatorTimezone,
    locale: reqLocale,
  });
}
