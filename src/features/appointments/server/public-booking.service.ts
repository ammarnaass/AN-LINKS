import crypto from "crypto";
import { buildBookingCreatedPayload } from "../utils/booking-format";
import {
  findActiveCreatorServiceForBooking,
  findPublishedCreatorForBooking,
} from "./booking-queries.service";
import { assertNoGoogleCalendarConflict } from "./calendar-busy.helper";
import { reserveSlotAtomic } from "./slot-locker.service";
import { dispatchConfirmedGuestEffects } from "./public-booking.effects.helper";
import { resolvePaidGateway, validateBookingFields } from "./public-booking.validation";
import type {
  PublicApiCopy,
  PublicBookingBody,
  PublicBookingOutcome,
} from "./public-booking.types";

export type { PublicBookingBody, PublicBookingOutcome };

/** Creates a public booking slot, resolving payment gateway sessions and side effects. */
export async function createPublicBooking(params: {
  username: string;
  body: PublicBookingBody;
  locale: string;
  refCode: string | null;
  origin: string;
  t: PublicApiCopy;
}): Promise<PublicBookingOutcome> {
  const { username, body, locale: reqLocale, refCode: rawRefCode, origin, t } = params;
  const cleanUsername = username.toLowerCase().trim();
  const user = await findPublishedCreatorForBooking(cleanUsername);
  if (!user || !user.profile) {
    return { status: 404, payload: { success: false, error: t.accountUnavailable } };
  }

  const validated = validateBookingFields(body, t);
  if ("status" in validated) return validated;
  const { serviceId, clientPhone, clientNotes, clientTimezone, start } = validated;
  const service = await findActiveCreatorServiceForBooking(serviceId, user.id);
  if (!service) return { status: 404, payload: { success: false, error: t.serviceUnavailable } };

  const serviceDurationMinutes = Math.max(5, Number(service.durationMinutes) || 30);
  const serviceBufferMinutes = Math.max(0, Number(service.bufferMinutes) || 0);
  await assertNoGoogleCalendarConflict({
    creatorId: user.id,
    startTime: start,
    endTime: new Date(start.getTime() + serviceDurationMinutes * 60_000),
    bufferMinutes: serviceBufferMinutes,
    creatorTimezone: user.profile.timezone,
  });

  let isSandbox = false;
  let liveCheckoutUrl: string | undefined;
  let gatewayFeePercentage = 0;
  let gatewayFeeFixed = 0;
  const clientReferenceId = service.price > 0 ? `pay_${crypto.randomUUID()}` : null;
  let paymentId = clientReferenceId;

  if (service.price > 0) {
    const gateway = await resolvePaidGateway({
      user,
      service,
      fields: validated,
      cleanUsername,
      clientReferenceId,
      reqOrigin: origin,
      t,
    });
    if (!gateway.ok) return gateway.outcome;
    ({ isSandbox, liveCheckoutUrl, gatewayFeePercentage, gatewayFeeFixed, paymentId } = gateway.gw);
  }

  const eligibleRefCode = !isSandbox && service.price > 0 ? rawRefCode : null;
  const isPendingLive = Boolean(liveCheckoutUrl);
  const { booking, manageToken, creatorTimezone } = await reserveSlotAtomic({
    serviceId,
    creatorId: user.id,
    clientName: String(validated.clientName),
    clientEmail: String(validated.clientEmail),
    clientPhone: clientPhone ? String(clientPhone) : undefined,
    clientNotes: clientNotes ? String(clientNotes) : undefined,
    clientTimezone: clientTimezone ? String(clientTimezone) : undefined,
    gatewayCode: service.price > 0 ? String(validated.gatewayCode) : "free",
    startTime: start,
    status: isPendingLive ? "PENDING_PAYMENT" : "CONFIRMED",
    lockedUntil: isPendingLive ? new Date(Date.now() + 15 * 60_000) : null,
    isSandbox,
    paymentId,
    clientReferenceId,
    affiliateCode: eligibleRefCode,
    preferredLocale: reqLocale,
    gatewayFeePercentage,
    gatewayFeeFixed,
  });

  if (!isPendingLive) {
    await dispatchConfirmedGuestEffects({
      userId: user.id,
      booking,
      service,
      user,
      isSandbox,
      eligibleRefCode,
      manageToken,
      creatorTimezone,
      reqLocale,
    });
  }

  return {
    status: 200,
    payload: buildBookingCreatedPayload({
      booking,
      service,
      isPendingLive,
      liveCheckoutUrl,
      clientReferenceId,
      isSandbox,
      manageToken,
    }),
    claimCookieRef: isPendingLive && clientReferenceId ? clientReferenceId : null,
  };
}
