import { Prisma } from "@prisma/client";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { processPendingOutboxBatch } from "@/features/webhooks/services/webhook-outbox.service";
import { WebhookEventType } from "@/features/webhooks/types/webhooks.types";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { toIntlLocale } from "@/shared/i18n/utils/direction";
import { getMailerStrings, resolveMailLocale, wrapMailCard } from "@/shared/i18n/utils/mailer-i18n";
import {
  generateGoogleCalendarUrl,
  generateOutlookCalendarUrl,
} from "../services/calendar-export.service";

export function escapeHtml(str?: string | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Persists WebhookOutbox rows inside the caller's Prisma transaction for durability.
 */
export async function enqueueBookingWebhookTx(
  tx: Prisma.TransactionClient,
  creatorId: string,
  event: WebhookEventType,
  payload: Record<string, unknown>
) {
  if (!tx?.creatorWebhookEndpoint?.findMany || !tx?.webhookOutbox?.create) {
    return;
  }

  if (typeof tx.userSubscription?.findFirst === "function") {
    const activeSub = await tx.userSubscription.findFirst({
      where: { userId: creatorId, ...getActiveSubscriptionWhere() },
      include: { plan: { include: { quotas: true } } },
    });
    if (!activeSub?.plan?.quotas?.allowOutgoingWebhooks) {
      return;
    }
  }

  const endpoints = await tx.creatorWebhookEndpoint.findMany({
    where: {
      creatorId,
      isActive: true,
      events: { has: event },
    },
    select: { id: true },
  });

  if (!endpoints || endpoints.length === 0) return;

  await Promise.all(
    endpoints.map((ep: { id: string }) =>
      tx.webhookOutbox.create({
        data: {
          endpointId: ep.id,
          event,
          payload: payload as Prisma.InputJsonValue,
          status: "PENDING",
        },
      })
    )
  );
}

export interface BookingEmailDispatchParams {
  kind: "confirmed" | "rescheduled" | "cancelled";
  bookingId: string;
  manageToken?: string | null;
  clientName: string;
  clientEmail: string;
  creatorEmail?: string | null;
  creatorName: string;
  serviceTitle: string;
  meetingType?: string;
  meetingUrl?: string | null;
  meetingLocation?: string | null;
  startTime: Date;
  endTime: Date;
  creatorTimezone: string;
  cancelReason?: string | null;
  clientPhone?: string | null;
  whatsappEnabled?: boolean;
  locale?: Locale | string | null;
}

export async function dispatchBookingSideEffects(params: BookingEmailDispatchParams) {
  const mailLocale = resolveMailLocale(params.locale);
  const copy = getMailerStrings(mailLocale);
  const baseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");
  const manageUrl = params.manageToken
    ? `${baseUrl}/bookings/${encodeURIComponent(params.bookingId)}?token=${encodeURIComponent(params.manageToken)}`
    : null;

  const formattedDate = params.startTime.toLocaleString(toIntlLocale(mailLocale), {
    timeZone: params.creatorTimezone,
    dateStyle: "full",
    timeStyle: "short",
  });

  const calEvent = {
    bookingId: params.bookingId,
    title: `${params.serviceTitle} | AN LINKS`,
    startTime: params.startTime,
    endTime: params.endTime,
    meetingUrl: params.meetingUrl,
    meetingType: params.meetingType,
    location: params.meetingLocation,
    creatorName: params.creatorName,
    clientName: params.clientName,
  };

  const titles = {
    confirmed: `${copy.bookingTitles.confirmed}: ${params.serviceTitle}`,
    rescheduled: `${copy.bookingTitles.rescheduled}: ${params.serviceTitle}`,
    cancelled: `${copy.bookingTitles.cancelled}: ${params.serviceTitle}`,
  };

  const calLinksHtml =
    params.kind !== "cancelled"
      ? `<p style="font-size:12px;"><a href="${escapeHtml(generateGoogleCalendarUrl(calEvent))}" style="color:#93c5fd;">Google Calendar</a> • <a href="${escapeHtml(generateOutlookCalendarUrl(calEvent))}" style="color:#93c5fd;">Outlook</a></p>`
      : "";

  const clientHtml = wrapMailCard({
    locale: mailLocale,
    title: titles[params.kind],
    bodyHtml: `
      <p>${copy.bookingHello(params.clientName)}</p>
      <p>${copy.bookingLine(params.creatorName, formattedDate)}</p>
      ${params.cancelReason ? `<p style="color:#fda4af;">${copy.bookingReason(params.cancelReason)}</p>` : ""}
      ${calLinksHtml}
    `,
    ctaUrl: params.kind !== "cancelled" ? params.meetingUrl || undefined : undefined,
    ctaLabel: params.kind !== "cancelled" && params.meetingUrl ? copy.bookingJoin : undefined,
    footerHtml: manageUrl
      ? `${escapeHtml(copy.bookingManagePre)} <a href="${escapeHtml(manageUrl)}" style="color:#4edea3;">${escapeHtml(copy.bookingManageLink)}</a>`
      : undefined,
  });

  const creatorHtml = wrapMailCard({
    locale: mailLocale,
    title: copy.bookingCreatorTitle(params.kind),
    bodyHtml: `
      <p>${escapeHtml(copy.bookingServiceLabel)}: <strong>${escapeHtml(params.serviceTitle)}</strong></p>
      <p>${escapeHtml(copy.bookingClientLabel)}: ${escapeHtml(params.clientName)} (${escapeHtml(params.clientEmail)})</p>
      <p>${escapeHtml(copy.bookingDateLabel)}: <strong>${escapeHtml(formattedDate)}</strong></p>
    `,
  });

  const tasks: Promise<unknown>[] = [
    processPendingOutboxBatch(5),
    sendTransactionalEmail({
      to: params.clientEmail,
      subject: `${titles[params.kind]} | AN LINKS`,
      html: clientHtml,
    }),
  ];

  if (params.creatorEmail) {
    tasks.push(
      sendTransactionalEmail({
        to: params.creatorEmail,
        subject: `${titles[params.kind]} - ${params.clientName}`,
        html: creatorHtml,
      })
    );
  }

  if (params.whatsappEnabled && params.clientPhone && params.kind !== "cancelled") {
    const waText = params.meetingUrl
      ? copy.bookingWaWithUrl(params.clientName, params.serviceTitle, params.creatorName, formattedDate, params.meetingUrl)
      : copy.bookingWaNoUrl(params.clientName, params.serviceTitle, params.creatorName, formattedDate);
    tasks.push(sendWhatsAppMessage({ to: params.clientPhone, text: waText }));
  }

  await Promise.allSettled(tasks);
}
