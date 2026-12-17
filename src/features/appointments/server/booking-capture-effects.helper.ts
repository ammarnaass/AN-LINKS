import { prisma } from "@/shared/db";
import { dispatchBookingSideEffects, enqueueBookingWebhookTx } from "./booking-notifications.service";
import { deriveBookingManageToken } from "./booking-lock.helper";
import { triggerCalendarSyncAsync } from "./calendar-trigger.service";
import { notifyNewBooking } from "@/features/notifications/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server";
import { runInBackground } from "@/shared/lib/background-task";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Enqueue webhook & idempotent creator ledger credit inside confirmation transaction. */
export async function recordConfirmedBookingTxEffects(
  tx: TxClient,
  creatorId: string,
  updated: {
    id: string;
    serviceId: string;
    clientName: string;
    clientEmail: string;
    startTime: Date;
    endTime: Date;
    amountPaid: number;
    meetingUrl: string | null;
    isSandbox: boolean;
    creatorNetAmount: number;
  },
  service: { title?: string | null; currency?: string | null } | null | undefined
): Promise<void> {
  await enqueueBookingWebhookTx(tx, creatorId, "booking.confirmed", {
    bookingId: updated.id,
    serviceId: updated.serviceId,
    clientName: updated.clientName,
    clientEmail: updated.clientEmail,
    startTime: updated.startTime,
    endTime: updated.endTime,
    amountPaid: updated.amountPaid,
    currency: service?.currency || "SAR",
    meetingUrl: updated.meetingUrl,
  });

  if (typeof tx.creatorLedgerEntry?.upsert === "function" && !updated.isSandbox && updated.creatorNetAmount > 0) {
    await tx.creatorLedgerEntry.upsert({
      where: { idempotencyKey: `booking:${updated.id}` },
      update: {},
      create: {
        userId: creatorId,
        type: "CREDIT",
        sourceType: "APPOINTMENT",
        sourceId: updated.id,
        amount: updated.creatorNetAmount,
        currency: service?.currency || "SAR",
        description: `حجز استشارة: ${service?.title || updated.serviceId}`,
        idempotencyKey: `booking:${updated.id}`,
      },
    });
  }
}

/** Trigger notifications, CRM upsert, calendar sync, affiliate attribution, and emails after capture. */
export async function dispatchConfirmedBookingPostCapture(
  booking: {
    id: string;
    serviceId: string;
    clientName: string;
    clientEmail: string;
    clientPhone: string | null;
    clientNotes: string | null;
    clientTimezone: string | null;
    startTime: Date;
    endTime: Date;
    amountPaid: number;
    meetingUrl: string | null;
    isSandbox: boolean;
    affiliateCode?: string | null;
    preferredLocale?: string | null;
  },
  ex: {
    creatorId: string;
    affiliateCode?: string | null;
    preferredLocale?: string | null;
    service?: { title?: string | null; currency?: string | null; meetingType?: string | null; meetingLocation?: string | null } | null;
    creator?: {
      email?: string | null;
      username?: string | null;
      preferredLocale?: string | null;
      profile?: { displayName?: string | null; timezone?: string | null; whatsappAlertsEnabled?: boolean | null } | null;
    } | null;
  }
): Promise<void> {
  await runInBackground(() =>
    notifyNewBooking(ex.creatorId, {
      clientName: booking.clientName,
      serviceTitle: ex.service?.title || "استشارة",
      bookingId: booking.id,
    })
  );
  await runInBackground(() =>
    upsertAudienceCustomer({
      creatorId: ex.creatorId,
      email: booking.clientEmail,
      name: booking.clientName,
      phone: booking.clientPhone,
      tag: "حجز-موعد",
      orderAmount: booking.isSandbox ? 0 : booking.amountPaid,
      currency: ex.service?.currency,
      isBooking: true,
    })
  );
  await runInBackground(() =>
    triggerCalendarSyncAsync(
      {
        creatorId: ex.creatorId,
        serviceId: booking.serviceId,
        clientName: booking.clientName,
        clientEmail: booking.clientEmail,
        clientNotes: booking.clientNotes ?? undefined,
        clientTimezone: booking.clientTimezone || ex.creator?.profile?.timezone || "Asia/Riyadh",
        startTime: booking.startTime,
      },
      booking
    )
  );

  const refCode = booking.affiliateCode || ex.affiliateCode;
  if (refCode && !booking.isSandbox && booking.amountPaid > 0) {
    await runInBackground(() =>
      recordAffiliateConversionIfAttributed({
        bookingId: booking.id,
        creatorId: ex.creatorId,
        grossAmount: booking.amountPaid,
        currency: ex.service?.currency || "SAR",
        refCode,
        buyerEmail: booking.clientEmail,
      })
    );
  }

  await dispatchBookingSideEffects({
    kind: "confirmed",
    bookingId: booking.id,
    manageToken: deriveBookingManageToken(booking.id, booking.clientEmail),
    clientName: booking.clientName,
    clientEmail: booking.clientEmail,
    clientPhone: booking.clientPhone,
    whatsappEnabled: Boolean(ex.creator?.profile?.whatsappAlertsEnabled),
    creatorEmail: ex.creator?.email,
    creatorName: ex.creator?.profile?.displayName || ex.creator?.username || "Creator",
    serviceTitle: ex.service?.title || "استشارة",
    meetingType: ex.service?.meetingType || "ONLINE",
    meetingUrl: booking.meetingUrl,
    meetingLocation: ex.service?.meetingLocation,
    startTime: booking.startTime,
    endTime: booking.endTime,
    creatorTimezone: ex.creator?.profile?.timezone || "Asia/Riyadh",
    locale: booking.preferredLocale ?? ex.preferredLocale ?? ex.creator?.preferredLocale,
  }).catch((err) => console.error("Booking confirmation email dispatch failed:", err));
}
