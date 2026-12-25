import { BOOKING_EMAIL_REGEX } from "../validators/appointments.validator";
import {
  findActiveCreatorServiceForBooking,
  findPublishedCreatorForBooking,
} from "./booking-queries.service";
import { getCreatorAppointmentQuota } from "./services.service";
import { resolvePaidBookingGatewayCheckout } from "@/features/payments/server";
import type {
  PublicApiCopy,
  PublicBookingBody,
  PublicBookingOutcome,
  ValidatedBookingFields,
} from "./public-booking.types";

/** Validate required guest fields, email format, and start timestamp. */
export function validateBookingFields(
  body: PublicBookingBody,
  t: PublicApiCopy
): ValidatedBookingFields | PublicBookingOutcome {
  const { serviceId, clientName, clientEmail, clientPhone, clientNotes, clientTimezone, gatewayCode, startTime } = body;
  if (!serviceId || !clientName || clientName.trim().length < 2 || !startTime) {
    return { status: 400, payload: { success: false, error: t.bookFieldsReq } };
  }
  if (!clientEmail || !BOOKING_EMAIL_REGEX.test(String(clientEmail).trim())) {
    return { status: 400, payload: { success: false, error: t.invalidEmail } };
  }
  const start = new Date(startTime);
  if (isNaN(start.getTime())) {
    return { status: 400, payload: { success: false, error: t.bookStartInvalid } };
  }
  return { serviceId, clientName, clientEmail, clientPhone, clientNotes, clientTimezone, gatewayCode, start };
}

/** Check creator paid-service quota and initiate payment gateway checkout session. */
export async function resolvePaidGateway(params: {
  user: NonNullable<Awaited<ReturnType<typeof findPublishedCreatorForBooking>>>;
  service: NonNullable<Awaited<ReturnType<typeof findActiveCreatorServiceForBooking>>>;
  fields: ValidatedBookingFields & { start: Date };
  cleanUsername: string;
  clientReferenceId: string | null;
  reqOrigin: string;
  t: PublicApiCopy;
}) {
  const { user, service, fields, cleanUsername, clientReferenceId, reqOrigin, t } = params;
  const quota = await getCreatorAppointmentQuota(user.id);
  if (!quota.allowPaidServices) {
    return { ok: false as const, outcome: { status: 403, payload: { success: false, error: t.paidConsultDisabled } } };
  }
  const gw = await resolvePaidBookingGatewayCheckout({
    gatewayCode: fields.gatewayCode,
    serviceId: service.id,
    serviceTitle: service.title,
    servicePrice: service.price,
    serviceCurrency: service.currency,
    creatorId: user.id,
    cleanUsername,
    clientEmail: String(fields.clientEmail),
    clientName: String(fields.clientName),
    clientReferenceId: clientReferenceId!,
    reqOrigin,
    t,
  });
  if (!gw.ok) {
    return { ok: false as const, outcome: { status: gw.status ?? 400, payload: { success: false, error: gw.error } } };
  }
  return { ok: true as const, gw };
}
