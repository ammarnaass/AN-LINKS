export interface BioConfirmedBookingData {
  booking: {
    id: string;
    clientName: string;
    startTime: string | Date;
    meetingType?: string | null;
    meetingLocation?: string | null;
    meetingUrl?: string | null;
    amountPaid?: number;
    currency?: string;
  };
  calendarUrls: { google?: string; outlook?: string; ics?: string };
  manageUrl?: string;
}

export interface PendingBookingStoragePayload {
  email?: string;
  calendarUrls?: BioConfirmedBookingData["calendarUrls"];
  manageUrl?: string;
}

/** Reads and removes temporary pending booking metadata from sessionStorage. */
export function readPendingBookingCache(ref: string): PendingBookingStoragePayload | null {
  try {
    return JSON.parse(window.sessionStorage.getItem(`anlinks_pending_booking_${ref}`) || "null");
  } catch {
    return null;
  }
}

/** Saves temporary pending booking metadata to sessionStorage before gateway redirect. */
export function savePendingBookingCache(ref: string, payload: PendingBookingStoragePayload) {
  try {
    window.sessionStorage.setItem(`anlinks_pending_booking_${ref}`, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}
