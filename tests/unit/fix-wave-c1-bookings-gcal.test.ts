import crypto from "crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { afterMock } = vi.hoisted(() => ({ afterMock: vi.fn() }));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: afterMock };
});

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true, provider: "resend" }),
}));

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewBooking: vi.fn().mockResolvedValue(undefined),
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/webhooks/services/webhook-outbox.service", () => ({
  processPendingOutboxBatch: vi.fn().mockResolvedValue(0),
}));

vi.mock("@/features/payments/services/psp-adapters.service", () => ({
  createLivePspCheckoutSession: vi.fn().mockResolvedValue({
    ok: true,
    checkoutUrl: "https://pay.test/checkout",
    providerTxId: "cs_live_test",
  }),
  resolveLiveSecretKey: vi.fn().mockReturnValue("sk_live_test"),
}));

vi.mock("@/features/payments/services/psp-refund.service", () => ({
  refundLivePspPayment: vi.fn(),
  resolveRefundTargetId: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    profile: { findUnique: vi.fn() },
    consultationService: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    availabilityRule: { findFirst: vi.fn() },
    availabilityException: { findFirst: vi.fn() },
    appointmentBooking: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    nfcCardOrder: { findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn(), findUnique: vi.fn() },
    creatorCalendarIntegration: { findUnique: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    affiliateConversion: { findMany: vi.fn(), updateMany: vi.fn() },
    affiliateLink: { updateMany: vi.fn() },
    currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
    financialAuditLog: { create: vi.fn() },
    financialInvoice: { findFirst: vi.fn().mockResolvedValue(null) },
    userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
  },
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "@/features/payments/services/psp-refund.service";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import BookingPortalPage from "@/app/(public)/bookings/[id]/page";
import { GET as clientBookingGet, PATCH as clientBookingPatch } from "@/app/api/bio/bookings/[id]/route";
import { PATCH as creatorBookingPatch } from "@/app/api/appointments/bookings/[id]/route";
import { POST as bookAppointmentPost } from "@/app/api/bio/[username]/appointments/book/route";
import { POST as paymentsWebhookPost } from "@/app/api/payments/webhook/[gateway]/route";
import { cancelBookingAtomic, rescheduleBookingAtomic } from "@/features/appointments/server/booking-lifecycle.service";
import { getCreatorBookingsOverview } from "@/features/appointments/server/bookings.service";
import { confirmPendingBookingAtomic } from "@/features/appointments/server/booking-capture.service";
import { reserveSlotAtomic } from "@/features/appointments/server/slot-locker.service";
import {
  createGoogleCalendarMeeting,
  updateGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
} from "@/features/appointments/server/google-calendar.service";
import { classifyWebhookEventKind } from "@/features/payments/services/psp-webhook-parsers.service";

describe("Fix Wave C1: Client Booking Portal, Past Guard, Clawback, GCal Sync & Webhook Releases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    afterMock.mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders BookingPortalPage with bookingId & token and enforces token + SameOrigin on /api/bio/bookings/[id]", async () => {
    const element = await BookingPortalPage({
      params: Promise.resolve({ id: "bk_portal_1" }),
      searchParams: Promise.resolve({ token: "tok_secret_1" }),
    });
    expect((element as any).props).toEqual({
      bookingId: "bk_portal_1",
      initialToken: "tok_secret_1",
    });

    const tokenHash = crypto.createHash("sha256").update("tok_secret_1").digest("hex");
    vi.mocked(prisma.appointmentBooking.findUnique).mockResolvedValueOnce({
      id: "bk_portal_1",
      serviceId: "srv_1",
      clientName: "سالم",
      clientEmail: "salem@example.com",
      clientPhone: "+966500000001",
      clientNotes: null,
      startTime: new Date("2028-06-20T10:00:00Z"),
      endTime: new Date("2028-06-20T10:30:00Z"),
      status: "CONFIRMED",
      amountPaid: 100,
      meetingUrl: "https://meet.jit.si/ANLinks-1",
      rescheduleCount: 0,
      cancelReason: null,
      manageTokenHash: tokenHash,
      service: {
        id: "srv_1",
        title: "استشارة",
        durationMinutes: 30,
        price: 100,
        currency: "SAR",
        meetingType: "ONLINE",
        meetingLocation: null,
      },
      creator: {
        email: "cr@example.com",
        username: "ammar",
        profile: { displayName: "عمار", avatarUrl: null, timezone: "Asia/Riyadh" },
      },
    } as any);

    const badTokenRes = await clientBookingGet(
      new NextRequest("http://localhost:3000/api/bio/bookings/bk_portal_1", {
        headers: { "x-manage-token": "wrong_token" },
      }),
      { params: Promise.resolve({ id: "bk_portal_1" }) }
    );
    expect(badTokenRes.status).toBe(403);

    vi.mocked(prisma.appointmentBooking.findUnique).mockResolvedValueOnce({
      id: "bk_portal_1",
      serviceId: "srv_1",
      clientName: "سالم",
      clientEmail: "salem@example.com",
      clientPhone: "+966500000001",
      clientNotes: null,
      startTime: new Date("2028-06-20T10:00:00Z"),
      endTime: new Date("2028-06-20T10:30:00Z"),
      status: "CONFIRMED",
      amountPaid: 100,
      meetingUrl: "https://meet.jit.si/ANLinks-1",
      rescheduleCount: 0,
      cancelReason: null,
      manageTokenHash: tokenHash,
      service: {
        id: "srv_1",
        title: "استشارة",
        durationMinutes: 30,
        price: 100,
        currency: "SAR",
        meetingType: "ONLINE",
        meetingLocation: null,
      },
      creator: {
        email: "cr@example.com",
        username: "ammar",
        profile: { displayName: "عمار", avatarUrl: null, timezone: "Asia/Riyadh" },
      },
    } as any);

    const okGetRes = await clientBookingGet(
      new NextRequest("http://localhost:3000/api/bio/bookings/bk_portal_1", {
        headers: { "x-manage-token": "tok_secret_1" },
      }),
      { params: Promise.resolve({ id: "bk_portal_1" }) }
    );
    expect(okGetRes.status).toBe(200);
    const getData = await okGetRes.json();
    expect(getData.booking.id).toBe("bk_portal_1");
    expect(getData.booking.manageTokenHash).toBeUndefined();

    const csrfRes = await clientBookingPatch(
      new NextRequest("http://localhost:3000/api/bio/bookings/bk_portal_1", {
        method: "PATCH",
        headers: { origin: "https://evil.test", "x-manage-token": "tok_secret_1" },
        body: JSON.stringify({ action: "cancel" }),
      }),
      { params: Promise.resolve({ id: "bk_portal_1" }) }
    );
    expect(csrfRes.status).toBe(403);
  });

  it("rejects client self-cancellation when booking startTime <= now and returns 409", async () => {
    const rawToken = "tok_past_1";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const pastBooking = {
      id: "bk_past",
      creatorId: "cr_1",
      serviceId: "srv_1",
      clientName: "سالم",
      clientEmail: "s@e.com",
      status: "CONFIRMED",
      startTime: new Date(Date.now() - 60_000),
      endTime: new Date(Date.now() + 1_740_000),
      isSandbox: false,
      amountPaid: 150,
      creatorNetAmount: 140,
      manageTokenHash: tokenHash,
      service: { title: "استشارة", currency: "SAR" },
    };

    const tx = {
      $executeRawUnsafe: vi.fn(),
      appointmentBooking: {
        findUnique: vi.fn().mockResolvedValue(pastBooking),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(tx));

    await expect(cancelBookingAtomic("bk_past", rawToken)).rejects.toThrow("PAST_BOOKING_CANNOT_CANCEL");
    expect(refundLivePspPayment).not.toHaveBeenCalled();

    const patchRes = await clientBookingPatch(
      new NextRequest("http://localhost:3000/api/bio/bookings/bk_past", {
        method: "PATCH",
        headers: { "x-manage-token": rawToken },
        body: JSON.stringify({ action: "cancel", cancelReason: "late" }),
      }),
      { params: Promise.resolve({ id: "bk_past" }) }
    );
    expect(patchRes.status).toBe(409);
  });

  it("claws back attributed AffiliateConversion, link counters & ledger entries on paid booking cancellation", async () => {
    const rawToken = "tok_aff_claw";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const paidBooking = {
      id: "bk_aff_1",
      creatorId: "cr_1",
      serviceId: "srv_1",
      clientName: "علي",
      clientEmail: "ali@e.com",
      status: "CONFIRMED",
      startTime: new Date(Date.now() + 86_400_000),
      endTime: new Date(Date.now() + 86_400_000 + 1_800_000),
      isSandbox: false,
      amountPaid: 200,
      creatorNetAmount: 185,
      gatewayCode: "moyasar",
      paymentId: "pay_live_aff_1",
      manageTokenHash: tokenHash,
      service: { title: "استشارة", currency: "SAR" },
    };

    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_m",
    } as any);
    vi.mocked(refundLivePspPayment).mockResolvedValueOnce({ ok: true });

    const tx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findUnique: vi.fn().mockResolvedValue(paidBooking),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({ ...paidBooking, status: "CANCELLED" }),
      },
      affiliateConversion: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "conv_bk_1",
            commissionAmount: 40,
            currency: "SAR",
            status: "APPROVED",
            link: { id: "link_1", affiliateUserId: "aff_u1", affiliateCode: "PARTNER20" },
          },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      affiliateLink: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(tx));

    await cancelBookingAtomic("bk_aff_1", rawToken, "Customer cancel");

    expect(tx.affiliateConversion.updateMany).toHaveBeenCalledWith({
      where: { id: "conv_bk_1", status: { not: "REJECTED" } },
      data: { status: "REJECTED" },
    });
    expect(tx.affiliateLink.updateMany).toHaveBeenCalledWith({
      where: { id: "link_1", conversionsCount: { gt: 0 } },
      data: { conversionsCount: { decrement: 1 } },
    });
    expect(tx.affiliateLink.updateMany).toHaveBeenCalledWith({
      where: { id: "link_1", totalEarnedSar: { gte: 40 } },
      data: { totalEarnedSar: { decrement: 40 } },
    });
    expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idempotencyKey: "refund:aff_credit:conv_bk_1" },
        create: expect.objectContaining({ userId: "aff_u1", type: "DEBIT", amount: 40 }),
      })
    );
    expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idempotencyKey: "refund:aff_deduction:conv_bk_1" },
        create: expect.objectContaining({ userId: "cr_1", type: "CREDIT", amount: 40 }),
      })
    );
  });

  it("persists googleCalendarEventId on create and handles PATCH update & DELETE cancel (including 404/410)", async () => {
    vi.mocked(prisma.creatorCalendarIntegration.findUnique).mockResolvedValue({
      userId: "cr_1",
      syncEnabled: true,
      accessToken: "ya29.test_token",
      expiresAt: new Date(Date.now() + 3_600_000),
    } as any);
    vi.mocked(prisma.appointmentBooking.update).mockResolvedValue({ id: "bk_gcal_1" } as any);

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "gcal_evt_123", hangoutLink: "https://meet.google.com/abc" }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "gcal_evt_123" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Gone" } }), { status: 410 }));

    const created = await createGoogleCalendarMeeting({
      userId: "cr_1",
      bookingId: "bk_gcal_1",
      clientName: "سالم",
      clientEmail: "s@e.com",
      serviceTitle: "استشارة",
      startTime: new Date("2028-06-20T10:00:00Z"),
      durationMinutes: 30,
      timezone: "UTC",
    });
    expect(created.success).toBe(true);
    expect(created.eventId).toBe("gcal_evt_123");
    expect(prisma.appointmentBooking.update).toHaveBeenCalledWith({
      where: { id: "bk_gcal_1" },
      data: { googleCalendarEventId: "gcal_evt_123" },
    });

    const patched = await updateGoogleCalendarEvent({
      userId: "cr_1",
      eventId: "gcal_evt_123",
      startTime: new Date("2028-06-21T10:00:00Z"),
      durationMinutes: 30,
      timezone: "UTC",
    });
    expect(patched.success).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://www.googleapis.com/calendar/v3/calendars/primary/events/gcal_evt_123",
      expect.objectContaining({ method: "PATCH" })
    );

    const deletedGone = await deleteGoogleCalendarEvent("cr_1", "gcal_evt_123");
    expect(deletedGone.success).toBe(true);
    expect(deletedGone.notFound).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      "https://www.googleapis.com/calendar/v3/calendars/primary/events/gcal_evt_123",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("blocks booking in reserveSlotAtomic and /book route when Google Calendar freeBusy overlaps (409 SLOT_BUSY_CALENDAR)", async () => {
    const slotStart = new Date(Date.now() + 86_400_000);
    slotStart.setUTCHours(10, 0, 0, 0);
    const busyStart = new Date(slotStart.getTime() - 15 * 60_000);
    const busyEnd = new Date(slotStart.getTime() + 45 * 60_000);

    vi.mocked(prisma.profile.findUnique).mockResolvedValue({ timezone: "UTC" } as any);
    vi.mocked(prisma.consultationService.findFirst).mockResolvedValue({
      id: "srv_1",
      creatorId: "cr_1",
      title: "استشارة",
      price: 100,
      currency: "SAR",
      durationMinutes: 30,
      bufferMinutes: 0,
      meetingType: "ONLINE",
      isActive: true,
    } as any);
    vi.mocked(prisma.creatorCalendarIntegration.findUnique).mockResolvedValue({
      userId: "cr_1",
      syncEnabled: true,
      accessToken: "ya29.test_token",
      expiresAt: new Date(Date.now() + 3_600_000),
    } as any);

    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          calendars: {
            primary: {
              busy: [{ start: busyStart.toISOString(), end: busyEnd.toISOString() }],
            },
          },
        }),
        { status: 200 }
      )
    );

    await expect(
      reserveSlotAtomic({
        serviceId: "srv_1",
        creatorId: "cr_1",
        clientName: "سارة",
        clientEmail: "sara@example.com",
        startTime: slotStart,
      })
    ).rejects.toThrow("SLOT_BUSY_CALENDAR");
    expect(prisma.$transaction).not.toHaveBeenCalled();

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "cr_1",
      username: "ammar",
      email: "c@e.com",
      isSuspended: false,
      profile: { displayName: "Ammar", isPublished: true, timezone: "UTC", whatsappAlertsEnabled: false },
    } as any);
    const res = await bookAppointmentPost(
      new NextRequest("http://localhost:3000/api/bio/ammar/appointments/book", {
        method: "POST",
        body: JSON.stringify({
          serviceId: "srv_1",
          clientName: "سارة",
          clientEmail: "sara@example.com",
          gatewayCode: "stripe",
          startTime: slotStart.toISOString(),
        }),
      }),
      { params: Promise.resolve({ username: "ammar" }) }
    );
    expect(res.status).toBe(409);
    expect(createLivePspCheckoutSession).not.toHaveBeenCalled();
  });

  it("excludes sandbox bookings from getCreatorBookingsOverview revenue by selecting isSandbox", async () => {
    vi.mocked(prisma.appointmentBooking.findMany).mockResolvedValueOnce([
      {
        id: "bk_real",
        status: "CONFIRMED",
        startTime: new Date("2028-06-20T10:00:00Z"),
        amountPaid: 200,
        creatorNetAmount: 190,
        isSandbox: false,
        service: { price: 200, currency: "SAR" },
      },
      {
        id: "bk_sbx",
        status: "CONFIRMED",
        startTime: new Date("2028-06-21T10:00:00Z"),
        amountPaid: 500,
        creatorNetAmount: 0,
        isSandbox: true,
        service: { price: 500, currency: "SAR" },
      },
    ] as any);
    vi.mocked(prisma.consultationService.findMany).mockResolvedValueOnce([{ currency: "SAR" }] as any);

    const overview = await getCreatorBookingsOverview("cr_1");
    expect(prisma.appointmentBooking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ isSandbox: true }),
      })
    );
    expect(overview.stats.totalRevenue).toBe(200);
    expect(overview.stats.netRevenue).toBe(190);
  });

  it("passes whatsapp/meeting fields and triggers GCal delete on creator PATCH /api/appointments/bookings/[id]", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: "cr_1" } } as any);
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    const target = {
      id: "bk_cr_cancel",
      creatorId: "cr_1",
      serviceId: "srv_1",
      clientName: "فهد",
      clientEmail: "fahad@example.com",
      clientPhone: "+966555555555",
      meetingUrl: "https://meet.jit.si/ANLinks-xyz",
      googleCalendarEventId: "gcal_del_1",
      startTime: new Date("2028-06-22T10:00:00Z"),
      endTime: new Date("2028-06-22T10:30:00Z"),
      status: "CONFIRMED",
      isSandbox: true,
      amountPaid: 0,
      creatorNetAmount: 0,
      service: { title: "استشارة", currency: "SAR" },
    };

    const tx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(target),
        update: vi.fn().mockResolvedValue({ ...target, status: "CANCELLED", cancelReason: "ظرف طارئ" }),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(tx));
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      email: "cr@example.com",
      username: "ammar",
      profile: { displayName: "عمار", timezone: "UTC", whatsappAlertsEnabled: true },
    } as any);
    vi.mocked(prisma.creatorCalendarIntegration.findUnique).mockResolvedValueOnce({
      userId: "cr_1",
      syncEnabled: true,
      accessToken: "ya29.tok",
      expiresAt: new Date(Date.now() + 3_600_000),
    } as any);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const res = await creatorBookingPatch(
      new NextRequest("http://localhost:3000/api/appointments/bookings/bk_cr_cancel", {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED", cancelReason: "ظرف طارئ" }),
      }),
      { params: Promise.resolve({ id: "bk_cr_cancel" }) }
    );
    expect(res.status).toBe(200);
    for (const fn of scheduled) await fn();
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events/gcal_del_1",
      expect.objectContaining({ method: "DELETE" })
    );
    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          profile: { select: expect.objectContaining({ whatsappAlertsEnabled: true }) },
        }),
      })
    );
    expect(sendWhatsAppMessage).not.toHaveBeenCalled();
  });

  it("triggers automatic PSP refund (or logs FinancialAuditLog on failure) when live booking capture hits SLOT_NO_LONGER_AVAILABLE", async () => {
    const conflictBooking = {
      id: "bk_late_1",
      creatorId: "cr_1",
      serviceId: "srv_1",
      clientName: "نورة",
      clientEmail: "n@e.com",
      startTime: new Date("2028-06-25T10:00:00Z"),
      endTime: new Date("2028-06-25T10:30:00Z"),
      status: "PENDING_PAYMENT",
      isSandbox: false,
      amountPaid: 250,
      creatorNetAmount: 230,
      gatewayCode: "stripe",
      paymentId: "pi_late_1",
      clientReferenceId: "pay_late_1",
      bufferMinutes: 0,
      service: { title: "استشارة", currency: "SAR", bufferMinutes: 0 },
      creator: { email: "c@e.com", username: "c1", profile: { displayName: "C1", timezone: "UTC", whatsappAlertsEnabled: false } },
    };

    const conflictTx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(conflictBooking),
        findUnique: vi.fn().mockResolvedValue(conflictBooking),
        findMany: vi.fn().mockResolvedValue([
          { id: "bk_winner", startTime: conflictBooking.startTime, endTime: conflictBooking.endTime, status: "CONFIRMED", lockedUntil: null, bufferMinutes: 0 },
        ]),
        update: vi.fn(),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(conflictTx));
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_s",
    } as any);
    vi.mocked(refundLivePspPayment).mockResolvedValueOnce({ ok: true });
    vi.mocked(prisma.appointmentBooking.update).mockResolvedValueOnce({ ...conflictBooking, status: "EXPIRED" } as any);

    await expect(confirmPendingBookingAtomic("pay_late_1")).rejects.toThrow("SLOT_NO_LONGER_AVAILABLE");
    expect(refundLivePspPayment).toHaveBeenCalledWith(
      expect.objectContaining({ gatewayCode: "stripe", providerTxId: "pi_late_1", amount: 250 })
    );
    expect(prisma.appointmentBooking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bk_late_1" },
        data: expect.objectContaining({ status: "EXPIRED" }),
      })
    );

    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(conflictTx));
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_s",
    } as any);
    vi.mocked(refundLivePspPayment).mockResolvedValueOnce({ ok: false, error: "PSP_ERROR" });

    await expect(confirmPendingBookingAtomic("pay_late_1")).rejects.toThrow("SLOT_NO_LONGER_AVAILABLE");
    expect(prisma.financialAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "BOOKING_CONFLICT_REFUND_FAILED",
          entity: "AppointmentBooking",
          entityId: "bk_late_1",
        }),
      })
    );
  });

  it("releases PENDING_PAYMENT booking locks and PENDING digital order holds on failed/canceled/expired/voided webhooks", async () => {
    expect(classifyWebhookEventKind("stripe", { type: "checkout.session.expired" })).toBe("failed");
    expect(classifyWebhookEventKind("tap", { status: "VOIDED" })).toBe("canceled");

    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValue({ code: "stripe", webhookSecret: null } as any);

    const tx = {
      appointmentBooking: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      digitalOrder: {
        findMany: vi.fn().mockResolvedValue([{ id: "ord_pending_1" }]),
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementation(async (cb: any) => cb(tx));

    const expiredRes = await paymentsWebhookPost(
      new NextRequest("http://localhost:3000/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.expired",
          data: { object: { id: "cs_exp_1", client_reference_id: "ord_ref_exp_1" } },
        }),
      }),
      { params: Promise.resolve({ gateway: "stripe" }) }
    );
    expect(expiredRes.status).toBe(200);
    expect(tx.appointmentBooking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PENDING_PAYMENT" }),
        data: expect.objectContaining({ status: "EXPIRED", lockedUntil: null }),
      })
    );
    expect(tx.digitalOrder.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ id: { in: ["ord_pending_1"] } }, { parentOrderId: { in: ["ord_pending_1"] } }],
          status: "PENDING",
        },
        data: { status: "FAILED" },
      })
    );

    const voidRes = await paymentsWebhookPost(
      new NextRequest("http://localhost:3000/api/payments/webhook/tap", {
        method: "POST",
        body: JSON.stringify({
          id: "chg_void_1",
          status: "VOIDED",
          reference: { order: "pay_void_1" },
        }),
      }),
      { params: Promise.resolve({ gateway: "tap" }) }
    );
    expect(voidRes.status).toBe(200);
    expect(tx.appointmentBooking.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PENDING_PAYMENT" }),
        data: expect.objectContaining({ status: "CANCELLED", lockedUntil: null }),
      })
    );
  });

  it("triggers Google Calendar PATCH on rescheduleBookingAtomic and verifies reschedule via /api/bio/bookings/[id]", async () => {
    const rawToken = "tok_resched_1";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    const currentStart = new Date(Date.now() + 2 * 86_400_000);
    currentStart.setUTCHours(10, 0, 0, 0);
    const nextStart = new Date(Date.now() + 3 * 86_400_000);
    nextStart.setUTCHours(11, 0, 0, 0);

    const existingBooking = {
      id: "bk_resched_1",
      creatorId: "cr_1",
      serviceId: "srv_1",
      clientName: "سالم",
      clientEmail: "salem@example.com",
      clientPhone: null,
      status: "CONFIRMED",
      startTime: currentStart,
      endTime: new Date(currentStart.getTime() + 1_800_000),
      bufferMinutes: 0,
      rescheduleCount: 0,
      meetingUrl: "https://meet.jit.si/ANLinks-1",
      googleCalendarEventId: "gcal_resched_evt_1",
      manageTokenHash: tokenHash,
      service: { id: "srv_1", title: "استشارة", durationMinutes: 30, meetingType: "ONLINE", meetingLocation: null },
    };

    vi.mocked(prisma.appointmentBooking.findUnique).mockResolvedValueOnce({
      creatorId: "cr_1",
      bufferMinutes: 0,
      service: { durationMinutes: 30 },
    } as any);
    vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({ timezone: "UTC" } as any);
    vi.mocked(prisma.creatorCalendarIntegration.findUnique).mockResolvedValue({
      userId: "cr_1",
      syncEnabled: true,
      accessToken: "ya29.tok",
      expiresAt: new Date(Date.now() + 3_600_000),
    } as any);

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ calendars: { primary: { busy: [] } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "gcal_resched_evt_1" }), { status: 200 }));

    const tx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findUnique: vi.fn().mockResolvedValue(existingBooking),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({
          ...existingBooking,
          startTime: nextStart,
          endTime: new Date(nextStart.getTime() + 1_800_000),
          rescheduleCount: 1,
        }),
      },
      profile: { findUnique: vi.fn().mockResolvedValue({ timezone: "UTC" }) },
      availabilityRule: {
        findFirst: vi.fn().mockResolvedValue({
          dayOfWeek: nextStart.getUTCDay(),
          startTime: "09:00",
          endTime: "17:00",
          slotMinutes: 30,
          isActive: true,
        }),
      },
      availabilityException: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(tx));
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      email: "cr@example.com",
      username: "ammar",
      profile: { displayName: "عمار", whatsappAlertsEnabled: false },
    } as any);

    const res = await clientBookingPatch(
      new NextRequest("http://localhost:3000/api/bio/bookings/bk_resched_1", {
        method: "PATCH",
        headers: { "x-manage-token": rawToken },
        body: JSON.stringify({ action: "reschedule", newStartTime: nextStart.toISOString() }),
      }),
      { params: Promise.resolve({ id: "bk_resched_1" }) }
    );
    expect(res.status).toBe(200);
    for (const fn of scheduled) await fn();

    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://www.googleapis.com/calendar/v3/calendars/primary/events/gcal_resched_evt_1",
      expect.objectContaining({ method: "PATCH" })
    );
  });
});
