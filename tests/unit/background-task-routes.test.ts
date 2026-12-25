import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { afterMock } = vi.hoisted(() => ({
  afterMock: vi.fn(),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: afterMock,
  };
});

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    consultationService: { findFirst: vi.fn() },
    creatorSubscriber: { upsert: vi.fn() },
  },
}));

vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/features/appointments/server/calendar-busy.helper", async () => {
  const actual = await vi.importActual<typeof import("@/features/appointments/server/calendar-busy.helper")>(
    "@/features/appointments/server/calendar-busy.helper"
  );
  return {
    ...actual,
    assertNoGoogleCalendarConflict: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/features/appointments/server/booking-notifications.service", async () => {
  const actual = await vi.importActual<typeof import("@/features/appointments/server/booking-notifications.service")>(
    "@/features/appointments/server/booking-notifications.service"
  );
  return {
    ...actual,
    dispatchBookingSideEffects: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/features/appointments/server/services.service", async () => {
  const actual = await vi.importActual<typeof import("@/features/appointments/server/services.service")>(
    "@/features/appointments/server/services.service"
  );
  return {
    ...actual,
    getCreatorAppointmentQuota: vi.fn().mockResolvedValue({ allowPaidServices: true }),
  };
});

vi.mock("@/features/appointments/server/slot-locker.service", async () => {
  const actual = await vi.importActual<typeof import("@/features/appointments/server/slot-locker.service")>(
    "@/features/appointments/server/slot-locker.service"
  );
  return {
    ...actual,
    reserveSlotAtomic: vi.fn().mockResolvedValue({
      booking: {
        id: "book_1",
        clientName: "سارة",
        clientEmail: "sara@example.com",
        clientPhone: null,
        meetingUrl: "https://meet.jit.si/test",
        startTime: new Date("2028-06-15T10:00:00Z"),
        endTime: new Date("2028-06-15T10:30:00Z"),
        amountPaid: 0,
      },
      manageToken: "tok_1",
      creatorTimezone: "Asia/Riyadh",
    }),
  };
});

vi.mock("@/features/notifications/server", () => ({
  notifyNewBooking: vi.fn().mockResolvedValue({ sent: 1, pruned: 0 }),
}));

vi.mock("@/features/crm/server", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue([]),
}));

import { prisma } from "@/shared/db";
import { notifyNewBooking } from "@/features/notifications/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { POST as bookPost } from "@/app/api/bio/[username]/appointments/book/route";
import { POST as subscribePost } from "@/app/api/bio/[username]/subscribe/route";

describe("Route handlers schedule side effects via Next.js after()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("appointments/book schedules push & CRM upsert via after() on confirmed booking", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "creator_1",
      username: "ammar",
      email: "c@example.com",
      isSuspended: false,
      profile: { displayName: "Ammar", isPublished: true, timezone: "Asia/Riyadh", whatsappAlertsEnabled: false },
    } as any);
    vi.mocked(prisma.consultationService.findFirst).mockResolvedValueOnce({
      id: "srv_1",
      title: "استشارة سريعة",
      price: 0,
      currency: "SAR",
      meetingType: "ONLINE",
      meetingLocation: null,
    } as any);

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/appointments/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: "srv_1",
        clientName: "سارة",
        clientEmail: "sara@example.com",
        startTime: "2028-06-15T10:00:00Z",
      }),
    });

    const res = await bookPost(req, { params: Promise.resolve({ username: "ammar" }) });
    expect(res.status).toBe(200);
    expect(afterMock).toHaveBeenCalledTimes(2);
    expect(notifyNewBooking).not.toHaveBeenCalled();
    expect(upsertAudienceCustomer).not.toHaveBeenCalled();

    for (const fn of scheduled) {
      await fn();
    }
    expect(notifyNewBooking).toHaveBeenCalledTimes(1);
    expect(upsertAudienceCustomer).toHaveBeenCalledTimes(1);
  });

  it("subscribe schedules welcome email & CRM upsert via after() and awaits lead webhook outbox", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "creator_1",
      isSuspended: false,
      profile: {
        newsletterEnabled: true,
        displayName: "Ammar",
        welcomeSubject: "مرحبا",
        welcomeBody: "أهلاً بك",
        welcomeGiftUrl: null,
      },
    } as any);
    vi.mocked(prisma.creatorSubscriber.upsert).mockResolvedValueOnce({
      id: "sub_1",
      email: "sub@example.com",
      name: "Ali",
      createdAt: new Date("2026-12-03T10:00:00Z"),
    } as any);

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "sub@example.com", name: "Ali" }),
    });

    const res = await subscribePost(req, { params: Promise.resolve({ username: "ammar" }) });
    expect(res.status).toBe(200);
    expect(enqueueWebhookEvent).toHaveBeenCalledWith(
      expect.objectContaining({ creatorId: "creator_1", event: "lead.collected" })
    );
    expect(afterMock).toHaveBeenCalledTimes(2);
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(upsertAudienceCustomer).not.toHaveBeenCalled();

    for (const fn of scheduled) {
      await fn();
    }
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(upsertAudienceCustomer).toHaveBeenCalledTimes(1);
  });
});
