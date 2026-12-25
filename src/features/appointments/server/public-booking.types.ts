import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

export interface PublicBookingBody {
  locale?: unknown;
  serviceId?: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientNotes?: string;
  clientTimezone?: string;
  gatewayCode?: string;
  startTime?: string | number | Date;
  [key: string]: unknown;
}

export interface PublicBookingOutcome {
  status: number;
  payload: unknown;
  claimCookieRef?: string | null;
}

export interface ValidatedBookingFields {
  serviceId: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  clientNotes?: string;
  clientTimezone?: string;
  gatewayCode?: string;
  start: Date;
}
