import type { ConsultationServiceItem } from "./appointments.types";

export interface BookingRecord {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string | null;
  clientNotes?: string | null;
  startTime: string | Date;
  endTime: string | Date;
  status: string;
  amountPaid?: number;
  creatorNetAmount?: number;
  gatewayCode?: string | null;
  meetingUrl?: string | null;
  service?: {
    title: string;
    price: number;
    currency: string;
    durationMinutes: number;
    meetingType?: string;
    meetingLocation?: string | null;
  } | null;
}

export interface PortalBookingData {
  id: string;
  clientName: string;
  clientEmail: string;
  clientNotes?: string | null;
  startTime: string;
  endTime: string;
  status: string;
  amountPaid: number;
  currency: string;
  meetingUrl?: string | null;
  rescheduleCount: number;
  cancelReason?: string | null;
  service: ConsultationServiceItem;
  creator: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    timezone: string;
  };
}
