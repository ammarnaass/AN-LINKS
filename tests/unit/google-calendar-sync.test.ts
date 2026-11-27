import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/shared/db";
import {
  buildGoogleCalendarAuthUrl,
  getCalendarIntegrationStatus,
  disconnectCalendarIntegration,
} from "@/features/appointments/server/google-calendar.service";
import { triggerCalendarSyncAsync } from "@/features/appointments/server/calendar-trigger.service";
import { calculateAvailableSlots } from "@/features/appointments";

describe("Google Calendar Two-Way Sync Engine", () => {
  const testEmail = `gcal_${Date.now()}@anlinks.dev`;
  let testUserId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        username: `gcal_${Date.now()}`,
        role: "USER",
        profile: {
          create: {
            displayName: "مستشار تقويم جوجل",
          },
        },
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    if (testUserId) {
      await prisma.creatorCalendarIntegration.deleteMany({ where: { userId: testUserId } }).catch(() => {});
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("builds a safe Google OAuth authorization URL with encoded state", () => {
    const origId = process.env.GOOGLE_CLIENT_ID;
    try {
      process.env.GOOGLE_CLIENT_ID = "mock-client-id-12345.apps.googleusercontent.com";
      const url = buildGoogleCalendarAuthUrl(testUserId, "https://anlinks.com/api/appointments/calendar/callback");

      expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url).toContain("mock-client-id-12345.apps.googleusercontent.com");
      expect(url).toContain("calendar.freebusy");
      expect(url).toContain("calendar.events");

      const parsedUrl = new URL(url);
      const state = parsedUrl.searchParams.get("state");
      expect(state).toBeTruthy();

      const decoded = JSON.parse(Buffer.from(state!, "base64url").toString("utf-8"));
      expect(decoded.userId).toBe(testUserId);
    } finally {
      process.env.GOOGLE_CLIENT_ID = origId;
    }
  });

  it("handles integration status and disconnect lifecycle in database", async () => {
    // 1. Initially unconnected
    const initialStatus = await getCalendarIntegrationStatus(testUserId);
    expect(initialStatus.isConnected).toBe(false);
    expect(initialStatus.email).toBeNull();

    // 2. Insert mock connected integration
    await prisma.creatorCalendarIntegration.create({
      data: {
        userId: testUserId,
        provider: "GOOGLE",
        email: "creator@gmail.com",
        accessToken: "ya29.mock_token_123",
        refreshToken: "1//mock_refresh_456",
        expiresAt: new Date(Date.now() + 3600000),
        syncEnabled: true,
        autoCreateEvent: true,
      },
    });

    const connectedStatus = await getCalendarIntegrationStatus(testUserId);
    expect(connectedStatus.isConnected).toBe(true);
    expect(connectedStatus.email).toBe("creator@gmail.com");
    expect(connectedStatus.syncEnabled).toBe(true);

    // 3. Disconnect
    const disconnected = await disconnectCalendarIntegration(testUserId);
    expect(disconnected).toBe(true);

    const afterStatus = await getCalendarIntegrationStatus(testUserId);
    expect(afterStatus.isConnected).toBe(false);
  });

  it("blocks slots when Google Calendar busy intervals are merged with existing bookings", () => {
    const testDate = new Date("2028-10-10T00:00:00Z");
    const rule = {
      dayOfWeek: 2,
      startTime: "09:00",
      endTime: "11:00",
      slotMinutes: 30,
    };

    // Google Calendar reported a busy block from 09:30 to 10:00 UTC
    const gcalBusy = [
      {
        start: new Date("2028-10-10T09:30:00Z"),
        end: new Date("2028-10-10T10:00:00Z"),
      },
    ];

    const mergedBookings = gcalBusy.map((b, i) => ({
      id: `gcal-${i}`,
      startTime: b.start,
      endTime: b.end,
      status: "CONFIRMED" as const,
      lockedUntil: null,
      bufferMinutes: 0,
    }));

    const slots = calculateAvailableSlots({
      date: testDate,
      rule,
      existingBookings: mergedBookings,
      durationMinutes: 30,
      now: new Date("2028-10-09T00:00:00Z"),
    });

    expect(slots.length).toBe(4);
    // 09:00 - 09:30 is available
    expect(slots[0]).toMatchObject({ startTime: "09:00", isAvailable: true });
    // 09:30 - 10:00 was busy in Google Calendar -> blocked!
    expect(slots[1]).toMatchObject({ startTime: "09:30", isAvailable: false });
    // 10:00 - 10:30 is available
    expect(slots[2]).toMatchObject({ startTime: "10:00", isAvailable: true });
    // 10:30 - 11:00 is available
    expect(slots[3]).toMatchObject({ startTime: "10:30", isAvailable: true });
  });

  it("executes triggerCalendarSyncAsync non-blockingly without throwing errors", async () => {
    await expect(
      triggerCalendarSyncAsync(
        {
          creatorId: testUserId,
          serviceId: "srv_mock",
          clientName: "أحمد العبدالله",
          clientEmail: "ahmed@example.com",
          startTime: new Date("2028-10-10T10:00:00Z"),
        },
        {
          id: "bk_mock",
          serviceId: "srv_mock",
          startTime: new Date("2028-10-10T10:00:00Z"),
          meetingUrl: null,
        }
      )
    ).resolves.not.toThrow();
  });
});
