import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { prisma } from "@/shared/db";
import { resolveStoredSecret, encryptSecret } from "@/shared/lib/crypto";
import {
  buildGoogleCalendarAuthUrl,
  exchangeGoogleOAuthCode,
  getValidAccessToken,
  getCalendarIntegrationStatus,
  disconnectCalendarIntegration,
} from "@/features/appointments/server/google-calendar.service";
import { triggerCalendarSyncAsync } from "@/features/appointments/server/calendar-trigger.service";
import { calculateAvailableSlots } from "@/features/appointments/server";

const TEST_ENC_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("Google Calendar Two-Way Sync Engine", () => {
  const testEmail = `gcal_${Date.now()}@anlinks.dev`;
  let testUserId = "";
  const origEncKey = process.env.PAYMENT_ENCRYPTION_KEY;

  beforeAll(async () => {
    process.env.PAYMENT_ENCRYPTION_KEY = process.env.PAYMENT_ENCRYPTION_KEY || TEST_ENC_KEY;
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
    if (origEncKey === undefined) delete process.env.PAYMENT_ENCRYPTION_KEY;
    else process.env.PAYMENT_ENCRYPTION_KEY = origEncKey;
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

  it("encrypts accessToken & refreshToken on OAuth exchange and decrypts on read/refresh", async () => {
    const origId = process.env.GOOGLE_CLIENT_ID;
    const origSecret = process.env.GOOGLE_CLIENT_SECRET;
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      process.env.GOOGLE_CLIENT_ID = "mock-client-id";
      process.env.GOOGLE_CLIENT_SECRET = "mock-client-secret";
      fetchSpy
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: "ya29.plain_access_token",
              refresh_token: "1//plain_refresh_token",
              expires_in: 3600,
            }),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ email: "creator@gmail.com" }), { status: 200 })
        );

      await exchangeGoogleOAuthCode("auth_code_1", "https://anlinks.com/cb", testUserId);

      const stored = await prisma.creatorCalendarIntegration.findUnique({
        where: { userId: testUserId },
      });
      expect(stored?.accessToken).toBeTruthy();
      expect(stored?.accessToken).not.toBe("ya29.plain_access_token");
      expect(stored?.accessToken?.split(":")).toHaveLength(3);
      expect(resolveStoredSecret(stored?.accessToken)).toBe("ya29.plain_access_token");

      expect(stored?.refreshToken).toBeTruthy();
      expect(stored?.refreshToken).not.toBe("1//plain_refresh_token");
      expect(stored?.refreshToken?.split(":")).toHaveLength(3);
      expect(resolveStoredSecret(stored?.refreshToken)).toBe("1//plain_refresh_token");

      // Valid unexpired token returns decrypted plaintext
      expect(await getValidAccessToken(testUserId)).toBe("ya29.plain_access_token");

      // Expired token sends decrypted refresh_token and encrypts new accessToken in DB
      await prisma.creatorCalendarIntegration.update({
        where: { userId: testUserId },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "ya29.refreshed_access", expires_in: 3600 }), { status: 200 })
      );
      expect(await getValidAccessToken(testUserId)).toBe("ya29.refreshed_access");

      const refreshCallBody = fetchSpy.mock.calls[2]?.[1]?.body as URLSearchParams;
      expect(refreshCallBody.get("refresh_token")).toBe("1//plain_refresh_token");

      const afterRefresh = await prisma.creatorCalendarIntegration.findUnique({ where: { userId: testUserId } });
      expect(afterRefresh?.accessToken).not.toBe("ya29.refreshed_access");
      expect(resolveStoredSecret(afterRefresh?.accessToken)).toBe("ya29.refreshed_access");

      // Backward compatibility: legacy plaintext tokens still resolve cleanly
      await prisma.creatorCalendarIntegration.update({
        where: { userId: testUserId },
        data: {
          accessToken: "ya29.legacy_plain",
          refreshToken: encryptSecret("1//encrypted_refresh"),
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });
      expect(await getValidAccessToken(testUserId)).toBe("ya29.legacy_plain");
    } finally {
      fetchSpy.mockRestore();
      process.env.GOOGLE_CLIENT_ID = origId;
      process.env.GOOGLE_CLIENT_SECRET = origSecret;
    }
  });
});
