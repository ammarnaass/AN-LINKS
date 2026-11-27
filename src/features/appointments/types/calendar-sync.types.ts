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
