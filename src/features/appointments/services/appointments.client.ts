import { fetchJson, postJson } from "@/shared/lib/api-client";
import type {
  AvailabilityExceptionItem,
  AvailabilityRuleInput,
  BookingOverviewStats,
  ConsultationServiceItem,
} from "../types/appointments.types";
import type { CalendarIntegrationDTO } from "../types/calendar-sync.types";
import type { BookingRecord } from "../types/booking-records.types";

export function fetchAppointmentsOverview() {
  return fetchJson<{
    success?: boolean;
    stats?: BookingOverviewStats;
    bookings?: BookingRecord[];
    services?: ConsultationServiceItem[];
    availability?: AvailabilityRuleInput[];
    timezone?: string;
    exceptions?: AvailabilityExceptionItem[];
    quota?: {
      allowAppointments: boolean;
      maxServices: number;
      allowPaidServices: boolean;
      storeCommissionRate: number;
    };
    error?: string;
  }>("/api/appointments/overview");
}

export function updateBookingStatusRequest(id: string, status: string, cancelReason?: string) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/appointments/bookings/${encodeURIComponent(id)}`,
    { status, cancelReason },
    "PATCH"
  );
}

export function saveAppointmentsAvailability(rules: AvailabilityRuleInput[], timezone: string) {
  return postJson<{ success?: boolean; error?: string }>("/api/appointments/availability", {
    rules,
    timezone,
  });
}

export function addAvailabilityException(date: string, reason: string) {
  return postJson<{ success?: boolean; error?: string }>("/api/appointments/availability", {
    action: "add_exception",
    date,
    reason,
  });
}

export function deleteAvailabilityException(exceptionId: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/appointments/availability?exceptionId=${encodeURIComponent(exceptionId)}`,
    { method: "DELETE" }
  );
}

export function fetchClientBookingPortal(bookingId: string, manageToken: string) {
  return fetchJson<{
    success?: boolean;
    booking?: unknown;
    calendarUrls?: { google?: string; ics?: string };
    error?: string;
  }>(`/api/bio/bookings/${encodeURIComponent(bookingId)}`, {
    headers: { "x-manage-token": manageToken },
    cache: "no-store",
  });
}

export function updateClientBookingPortal(
  bookingId: string,
  manageToken: string,
  payload: Record<string, unknown>
) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/bio/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-manage-token": manageToken },
      body: JSON.stringify(payload),
    }
  );
}

export function fetchGoogleCalendarStatus() {
  return fetchJson<{
    success?: boolean;
    status?: CalendarIntegrationDTO;
    integration?: CalendarIntegrationDTO;
    error?: string;
  }>("/api/appointments/calendar/status");
}

export function connectGoogleCalendar() {
  return fetchJson<{ success?: boolean; authUrl?: string; error?: string }>(
    "/api/appointments/calendar/connect"
  );
}

export function disconnectGoogleCalendar() {
  return fetchJson<{ success?: boolean; error?: string }>(
    "/api/appointments/calendar/disconnect",
    { method: "POST" }
  );
}

export function saveConsultationService(
  endpoint: string,
  method: "POST" | "PATCH",
  payload: Record<string, unknown>
) {
  return postJson<{ success?: boolean; error?: string }>(endpoint, payload, method);
}

export function toggleConsultationServiceActive(serviceId: string, isActive: boolean) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/appointments/services/${encodeURIComponent(serviceId)}`,
    { isActive },
    "PATCH"
  );
}

export function deleteConsultationService(serviceId: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/appointments/services/${encodeURIComponent(serviceId)}`,
    { method: "DELETE" }
  );
}

export function fetchBioAvailableSlots(username: string, serviceId: string, date: string) {
  return fetchJson<{
    success?: boolean;
    slots?: Array<{ startDateTime: string; endDateTime: string; [key: string]: unknown }>;
    creatorTimezone?: string;
    timezone?: string;
    availableDaysMask?: number[];
    blockedDates?: string[];
    isBlockedDate?: boolean;
    blockReason?: string;
    gateways?: unknown[];
    error?: string;
  }>(
    `/api/bio/${encodeURIComponent(username)}/appointments/slots?serviceId=${encodeURIComponent(
      serviceId
    )}&date=${encodeURIComponent(date)}`
  );
}
