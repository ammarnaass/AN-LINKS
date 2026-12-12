/** Builds the public response payload returned after reserving a bio consultation slot. */
export function buildBookingCreatedPayload(params: {
  booking: {
    id: string;
    clientName: string;
    startTime: Date | string;
    endTime: Date | string;
    status: string;
    amountPaid: number;
    meetingUrl?: string | null;
  };
  service: {
    currency: string;
    meetingType?: string | null;
    meetingLocation?: string | null;
  };
  isPendingLive: boolean;
  liveCheckoutUrl?: string;
  clientReferenceId: string | null;
  isSandbox: boolean;
  manageToken: string;
}) {
  const { booking, service, isPendingLive, liveCheckoutUrl, clientReferenceId, isSandbox, manageToken } = params;
  const tokenParam = encodeURIComponent(manageToken);
  return {
    success: true,
    pending: isPendingLive,
    checkoutUrl: liveCheckoutUrl,
    claimRef: clientReferenceId,
    booking: {
      id: booking.id,
      clientName: booking.clientName,
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: booking.status,
      isSandbox,
      amountPaid: booking.amountPaid,
      currency: service.currency,
      meetingType: service.meetingType,
      meetingLocation: service.meetingLocation,
      meetingUrl: booking.meetingUrl,
    },
    manageToken,
    manageUrl: `/bookings/${booking.id}?token=${tokenParam}`,
    meetingUrl: booking.meetingUrl,
    calendarUrls: {
      google: `/api/appointments/${booking.id}/calendar?format=google&token=${tokenParam}`,
      outlook: `/api/appointments/${booking.id}/calendar?format=outlook&token=${tokenParam}`,
      ics: `/api/appointments/${booking.id}/calendar?token=${tokenParam}`,
    },
  };
}
