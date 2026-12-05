export interface GoogleCalendarBusyInterval {
  start: Date | string;
  end: Date | string;
}

export interface CalendarIntegrationDTO {
  id?: string;
  provider: string;
  email?: string | null;
  syncEnabled: boolean;
  autoCreateEvent: boolean;
  lastSyncedAt?: string | null;
  isConnected: boolean;
}

export interface CreateCalendarMeetingInput {
  userId: string;
  bookingId?: string;
  clientName: string;
  clientEmail?: string | null;
  serviceTitle: string;
  startTime: Date;
  durationMinutes: number;
  timezone?: string;
  notes?: string | null;
}

export interface CreatedCalendarEventResult {
  success: boolean;
  eventId?: string;
  meetingUrl?: string;
  error?: string;
}

export interface UpdateCalendarEventInput {
  userId: string;
  eventId: string;
  startTime: Date;
  durationMinutes: number;
  timezone?: string;
  summary?: string;
  description?: string;
}

export interface CalendarEventMutationResult {
  success: boolean;
  notFound?: boolean;
  error?: string;
}
