import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

const { mockPrisma, mockSendEmail, mockAfter } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
    profile: { findUnique: vi.fn() },
    emailVerificationToken: { deleteMany: vi.fn(), create: vi.fn() },
    passwordResetToken: { deleteMany: vi.fn(), create: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    digitalOrder: { create: vi.fn(), count: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    courseEnrollment: { findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    paymentGateway: { findFirst: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    consultationService: { findFirst: vi.fn() },
    availabilityRule: { findFirst: vi.fn() },
    availabilityException: { findFirst: vi.fn() },
    appointmentBooking: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    creatorSubscriber: { count: vi.fn(), findMany: vi.fn(), upsert: vi.fn(), updateMany: vi.fn() },
    newsletterBroadcast: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    emailDripStep: { findMany: vi.fn() },
    emailDripDispatchLog: { create: vi.fn(), deleteMany: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    link: { findUnique: vi.fn() },
    $executeRawUnsafe: vi.fn(),
    $transaction: vi.fn(),
  },
  mockSendEmail: vi.fn(),
  mockAfter: vi.fn(),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: mockAfter };
});
vi.mock("next-auth", () => ({ getServerSession: vi.fn().mockResolvedValue({ user: { id: "creator_1", email: "c@example.com", role: "PRO" } }) }));
vi.mock("@/shared/db", () => ({ prisma: mockPrisma, db: mockPrisma }));
vi.mock("@/shared/db/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn().mockReturnValue(null) }));
vi.mock("@/shared/lib/mailer", async (orig) => {
  const actual = await orig<typeof import("@/shared/lib/mailer")>();
  return { ...actual, sendTransactionalEmail: mockSendEmail };
});
vi.mock("@/features/admin/server", async (orig) => {
  const actual = await orig<typeof import("@/features/admin/server")>();
  return {
    ...actual,
    getPlatformSettingsAsync: vi.fn().mockResolvedValue({ allowRegistration: true }),
  };
});
vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue(undefined),
  processPendingOutboxBatch: vi.fn().mockResolvedValue(0),
}));
vi.mock("@/features/notifications/server", () => ({
  notifyNewSale: vi.fn().mockResolvedValue(undefined),
  notifyNewBooking: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/crm/server", () => ({ upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/features/appointments/server", async (orig) => {
  const actual = await orig<typeof import("@/features/appointments/server")>();
  return {
    ...actual,
    triggerCalendarSyncAsync: vi.fn().mockResolvedValue(undefined),
    assertNoGoogleCalendarConflict: vi.fn().mockResolvedValue(undefined),
  };
});

import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as resendVerifPost } from "@/app/api/auth/resend-verification/route";
import { POST as forgotPassPost } from "@/app/api/auth/forgot-password/route";
import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { POST as libraryReqPost } from "@/app/api/library/request/route";
import { POST as bookPost } from "@/app/api/bio/[username]/appointments/book/route";
import { PATCH as bookingManagePatch } from "@/app/api/bio/bookings/[id]/route";
import { POST as broadcastPost } from "@/app/api/settings/newsletter/broadcast/route";
import { dispatchCreatorNewsletterBroadcast } from "@/features/newsletter/server/broadcast-dispatch.helper";
import { processPendingDripSequences } from "@/features/newsletter/server/email-drip.service";
import { processMembershipLifecycle } from "@/features/courses/server/membership-renewal.service";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server/checkout-recovery.service";
import { POST as verifyLinkPost } from "@/app/api/bio/verify-link/route";
import { GET as unsubGet } from "@/app/api/newsletter/unsubscribe/route";
import { deriveBookingManageToken } from "@/features/appointments/server";

describe("Audit v6 Task 3: Async Locale Propagation, Security & PWA SW Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendEmail.mockResolvedValue({ sent: true, provider: "resend", messageId: "m1" });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      typeof cb === "function" ? cb(mockPrisma) : Promise.all(cb)
    );
    mockAfter.mockImplementation((fn: () => Promise<unknown>) => {
      void fn();
    });
  });

  it("includes 0002_preferred_locale SQL migration for User, CreatorSubscriber, DigitalOrder, and AppointmentBooking", () => {
    const migPath = path.join(process.cwd(), "prisma", "migrations", "0002_preferred_locale", "migration.sql");
    expect(fs.existsSync(migPath)).toBe(true);
    const sql = fs.readFileSync(migPath, "utf8");
    expect(sql).toContain('"User"');
    expect(sql).toContain('"CreatorSubscriber"');
    expect(sql).toContain('"DigitalOrder"');
    expect(sql).toContain('"AppointmentBooking"');
    expect(sql).toContain('"preferredLocale"');
  });

  it("propagates cookie locale across register, resend-verification, and forgot-password", async () => {
    const prevKey = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = "re_test_locale_prop";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ id: "msg_locale_1" }),
      text: async () => "",
    } as unknown as Response);
    try {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: "u_1", email: "new@example.com", isSuspended: false, emailVerified: null, preferredLocale: "en" });
      mockPrisma.user.create.mockResolvedValueOnce({
        id: "u_1",
        email: "new@example.com",
        username: "newuser1",
        preferredLocale: "en",
        profile: { displayName: "New User" },
      });
      mockPrisma.emailVerificationToken.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.emailVerificationToken.create.mockResolvedValue({ id: "vt_1" });

      const regRes = await registerPost(
        new Request("https://anlinks.dev/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: "NEXT_LOCALE=en" },
          body: JSON.stringify({
            email: "new@example.com",
            password: "StrongPassword123!",
            username: "newuser1",
            displayName: "New User",
          }),
        })
      );
      expect(regRes.status).toBe(201);
      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ preferredLocale: "en" }) })
      );
      const regMailBody = JSON.parse(String(fetchSpy.mock.calls.at(-1)?.[1]?.body ?? "{}"));
      expect(regMailBody.html).toContain('dir="ltr"');
      expect(regMailBody.subject).toMatch(/Verify|confirm/i);

      fetchSpy.mockClear();
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_1", isSuspended: false, emailVerified: null, preferredLocale: "fr" });
      const resendRes = await resendVerifPost(
        new NextRequest("https://anlinks.dev/api/auth/resend-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: "anlinks_locale=fr" },
          body: JSON.stringify({ email: "new@example.com" }),
        })
      );
      expect(resendRes.status).toBe(200);
      const resendMailBody = JSON.parse(String(fetchSpy.mock.calls.at(-1)?.[1]?.body ?? "{}"));
      expect(resendMailBody.html).toContain('lang="fr"');
      expect(resendMailBody.subject).toContain("Confirmez");

      fetchSpy.mockClear();
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: "u_1",
        email: "new@example.com",
        isSuspended: false,
        passwordHash: "hash",
        emailVerified: new Date(),
        preferredLocale: "en",
      });
      mockPrisma.passwordResetToken.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.passwordResetToken.create.mockResolvedValue({ id: "prt_1" });
      const forgotRes = await forgotPassPost(
        new NextRequest("https://anlinks.dev/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: "anlinks_locale=en" },
          body: JSON.stringify({ email: "new@example.com" }),
        })
      );
      expect(forgotRes.status).toBe(200);
      const forgotMailBody = JSON.parse(String(fetchSpy.mock.calls.at(-1)?.[1]?.body ?? "{}"));
      expect(forgotMailBody.html).toContain('lang="en"');
      expect(forgotMailBody.subject).toContain("Reset");
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
    }
  });

  it("propagates locale through digital checkout course emails and library recovery requests", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "creator_1",
      isSuspended: false,
      profile: { whatsappAlertsEnabled: false },
    });
    mockPrisma.digitalProduct.findFirst.mockResolvedValueOnce({
      id: "course_1",
      creatorId: "creator_1",
      title: "Build Fast",
      price: 100,
      currency: "SAR",
      productType: "COURSE",
      isActive: true,
      salesCount: 0,
      stockLimit: null,
      bundleProductIds: [],
      fileUrl: null,
      vaultAssetKey: null,
    });
    mockPrisma.paymentGateway.findFirst.mockResolvedValueOnce({
      code: "mada",
      isEnabled: true,
      isTestMode: true,
      feePercentage: 0,
      feeFixed: 0,
    });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce(null);
    mockPrisma.digitalOrder.create.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "ord_loc_1",
      createdAt: new Date(),
      ...data,
    }));
    mockPrisma.digitalOrder.update.mockResolvedValueOnce({ id: "ord_loc_1" });
    mockPrisma.courseEnrollment.findUnique.mockResolvedValueOnce(null);
    mockPrisma.courseEnrollment.upsert.mockResolvedValueOnce({ id: "enr_1" });

    const chkRes = await bioCheckoutPost(
      new NextRequest("https://anlinks.dev/api/bio/ammar/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=en" },
        body: JSON.stringify({ productId: "course_1", buyerEmail: "student@example.com", gatewayCode: "mada" }),
      }),
      { params: Promise.resolve({ username: "ammar" }) }
    );
    expect(chkRes.status).toBe(200);
    expect(mockPrisma.digitalOrder.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ preferredLocale: "en" }) })
    );
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "student@example.com",
        html: expect.stringContaining('lang="en"'),
        subject: expect.stringContaining("Build Fast"),
      })
    );
    expect(mockSendEmail.mock.calls[0][0].subject).not.toMatch(/[\u0600-\u06FF]/);

    mockSendEmail.mockClear();
    mockPrisma.digitalOrder.count.mockResolvedValueOnce(2);
    const libRes = await libraryReqPost(
      new NextRequest("https://anlinks.dev/api/library/request", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=fr" },
        body: JSON.stringify({ email: "student@example.com" }),
      })
    );
    expect(libRes.status).toBe(200);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "student@example.com",
        html: expect.stringContaining('lang="fr"'),
        subject: expect.stringContaining("récupération"),
      })
    );
  });

  it("propagates locale on booking confirmation and booking reschedule/cancel emails", async () => {
    const slot = new Date(Date.now() + 3 * 86_400_000);
    slot.setUTCHours(10, 0, 0, 0);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "creator_1",
      username: "ammar",
      email: "c@example.com",
      isSuspended: false,
      profile: { displayName: "Ammar", isPublished: true, timezone: "UTC", whatsappAlertsEnabled: false },
    });
    mockPrisma.consultationService.findFirst.mockResolvedValue({
      id: "srv_1",
      creatorId: "creator_1",
      title: "Coaching Call",
      price: 0,
      currency: "SAR",
      durationMinutes: 30,
      bufferMinutes: 0,
      meetingType: "ONLINE",
      isActive: true,
    });
    mockPrisma.profile.findUnique.mockResolvedValue({ timezone: "UTC" });
    mockPrisma.availabilityRule.findFirst.mockResolvedValue({
      dayOfWeek: slot.getUTCDay(),
      startTime: "09:00",
      endTime: "17:00",
      slotMinutes: 30,
      isActive: true,
    });
    mockPrisma.availabilityException.findFirst.mockResolvedValue(null);
    mockPrisma.appointmentBooking.findMany.mockResolvedValue([]);
    mockPrisma.userSubscription.findFirst.mockResolvedValue(null);
    mockPrisma.appointmentBooking.create.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "book_en_1",
      ...data,
    }));

    const bookRes = await bookPost(
      new NextRequest("https://anlinks.dev/api/bio/ammar/appointments/book", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=en" },
        body: JSON.stringify({
          serviceId: "srv_1",
          clientName: "Alice",
          clientEmail: "alice@example.com",
          startTime: slot.toISOString(),
        }),
      }),
      { params: Promise.resolve({ username: "ammar" }) }
    );
    expect(bookRes.status).toBe(200);
    expect(mockPrisma.appointmentBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ preferredLocale: "en" }) })
    );
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "alice@example.com",
        html: expect.stringContaining('lang="en"'),
        subject: expect.stringContaining("Booking Confirmed"),
      })
    );

    mockSendEmail.mockClear();
    const token = deriveBookingManageToken("book_fr_1", "jean@example.com");
    const nextSlot = new Date(Date.now() + 4 * 86_400_000);
    nextSlot.setUTCHours(11, 0, 0, 0);
    mockPrisma.appointmentBooking.findUnique.mockResolvedValue({
      id: "book_fr_1",
      creatorId: "creator_1",
      serviceId: "srv_1",
      clientName: "Jean",
      clientEmail: "jean@example.com",
      clientPhone: null,
      startTime: new Date(Date.now() + 2 * 86_400_000),
      endTime: new Date(Date.now() + 2 * 86_400_000 + 1800_000),
      status: "CONFIRMED",
      preferredLocale: "fr",
      manageTokenHash: "x",
      rescheduleCount: 0,
      bufferMinutes: 0,
      service: { id: "srv_1", title: "Session Fr", durationMinutes: 30, bufferMinutes: 0, meetingType: "ONLINE" },
      creator: { email: "c@example.com", username: "ammar", profile: { displayName: "Ammar", timezone: "UTC", whatsappAlertsEnabled: false } },
    });
    mockPrisma.availabilityRule.findFirst.mockResolvedValue({
      dayOfWeek: nextSlot.getUTCDay(),
      startTime: "09:00",
      endTime: "17:00",
      slotMinutes: 30,
      isActive: true,
    });
    mockPrisma.appointmentBooking.update.mockResolvedValueOnce({
      id: "book_fr_1",
      creatorId: "creator_1",
      serviceId: "srv_1",
      clientName: "Jean",
      clientEmail: "jean@example.com",
      clientPhone: null,
      startTime: nextSlot,
      endTime: new Date(nextSlot.getTime() + 1800_000),
      meetingUrl: null,
      service: { title: "Session Fr", meetingType: "ONLINE", meetingLocation: null },
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      email: "c@example.com",
      username: "ammar",
      preferredLocale: "fr",
      profile: { displayName: "Ammar", whatsappAlertsEnabled: false },
    });

    const patchRes = await bookingManagePatch(
      new NextRequest("https://anlinks.dev/api/bio/bookings/book_fr_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=fr" },
        body: JSON.stringify({ action: "reschedule", token, newStartTime: nextSlot.toISOString() }),
      }),
      { params: Promise.resolve({ id: "book_fr_1" }) }
    );
    expect(patchRes.status).toBe(200);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "jean@example.com",
        subject: expect.stringContaining("Séance reprogrammée"),
      })
    );
  });

  it("localizes broadcast test prefix, subscriber broadcast/drip, renewal, and checkout recovery emails", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      email: "c@example.com",
      username: "ammar",
      preferredLocale: "en",
      profile: { displayName: "Ammar Studio" },
    });
    const testRes = await broadcastPost(
      new NextRequest("https://anlinks.dev/api/settings/newsletter/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=en" },
        body: JSON.stringify({ subject: "Spring Launch", content: "Hello team", testOnly: true }),
      })
    );
    expect(testRes.status).toBe(200);
    expect(mockSendEmail).toHaveBeenLastCalledWith(
      expect.objectContaining({
        subject: "[Test] Spring Launch",
        html: expect.stringContaining('lang="en"'),
      })
    );

    mockSendEmail.mockClear();
    mockPrisma.creatorSubscriber.count.mockResolvedValueOnce(1);
    mockPrisma.creatorSubscriber.findMany.mockResolvedValueOnce([
      { email: "fan@example.com", preferredLocale: "fr" },
    ]);
    mockPrisma.newsletterBroadcast.create.mockResolvedValueOnce({ id: "br_1" });
    await dispatchCreatorNewsletterBroadcast({
      creatorId: "creator_1",
      creatorName: "Ammar Studio",
      creatorSlug: "ammar",
      baseUrl: "https://anlinks.dev",
      subject: "Nouveauté",
      content: "Bonjour",
      locale: "ar",
    });
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "fan@example.com",
        html: expect.stringContaining('lang="fr"'),
        text: expect.stringContaining("Se désabonner"),
      })
    );

    mockSendEmail.mockClear();
    mockPrisma.emailDripStep.findMany.mockResolvedValueOnce([
      { id: "st_1", creatorId: "creator_1", delayDays: 1, subject: "Welcome", body: "Thanks", creator: { username: "ammar", profile: { displayName: "Ammar" } } },
    ]);
    mockPrisma.creatorSubscriber.findMany.mockResolvedValueOnce([
      { id: "sub_1", email: "drip@example.com", preferredLocale: "en" },
    ]);
    mockPrisma.emailDripDispatchLog.create.mockResolvedValueOnce({});
    await processPendingDripSequences("ar");
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "drip@example.com",
        html: expect.stringContaining("Unsubscribe"),
      })
    );

    mockSendEmail.mockClear();
    mockPrisma.courseEnrollment.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.courseEnrollment.findMany.mockResolvedValueOnce([
      {
        id: "enr_2",
        buyerEmail: "mem@example.com",
        expiresAt: new Date(Date.now() + 86_400_000),
        product: { title: "Pro Club", price: 50, currency: "SAR", creatorId: "c1", creator: { preferredLocale: "fr" } },
      },
    ]);
    mockPrisma.courseEnrollment.update.mockResolvedValueOnce({});
    await processMembershipLifecycle("ar");
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "mem@example.com",
        subject: expect.stringContaining("Rappel"),
        html: expect.stringContaining('lang="fr"'),
      })
    );

    mockSendEmail.mockClear();
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([
      {
        id: "ord_rec_1",
        buyerEmail: "buyer@example.com",
        buyerPhone: null,
        amount: 99,
        currency: "SAR",
        preferredLocale: "en",
        product: { title: "Design Pack", creatorId: "c1" },
      },
    ]);
    mockPrisma.digitalOrder.updateMany.mockResolvedValueOnce({ count: 1 });
    await processAbandonedCheckoutsRecovery({ creatorId: "c1", creatorUsername: "ammar", locale: "ar" });
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "buyer@example.com",
        subject: expect.stringContaining("Reminder to complete"),
        html: expect.stringContaining('lang="en"'),
      })
    );
  });

  it("blocks soft-deleted creator in verify-link, localizes invalid unsub sig, and hardens sw.js offline fallback", async () => {
    mockPrisma.link.findUnique.mockResolvedValueOnce({
      id: "lnk_1",
      pinCode: "1234",
      isActive: true,
      isArchived: false,
      scheduledStart: null,
      scheduledEnd: null,
      user: { isSuspended: false, isDeleted: true, profile: { isPublished: true } },
    });
    const vRes = await verifyLinkPost(
      new NextRequest("https://anlinks.dev/api/bio/verify-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId: "lnk_1", pin: "1234" }),
      })
    );
    expect(vRes.status).toBe(404);

    const unsubRes = await unsubGet(
      new NextRequest("https://anlinks.dev/api/newsletter/unsubscribe?email=a@b.com&sig=bad&lang=en")
    );
    expect(unsubRes.status).toBe(400);
    const unsubText = await unsubRes.text();
    expect(unsubText).not.toMatch(/[\u0600-\u06FF]/);
    expect(unsubText.toLowerCase()).toContain("invalid");

    const sw = fs.readFileSync(path.join(process.cwd(), "public", "sw.js"), "utf8");
    expect(sw).not.toMatch(/PRECACHE_ASSETS\s*=\s*\[\s*"\/"\s*,/);
    expect(sw).toContain('new Response("Offline"');
    expect(sw).toContain("503");
  });
});
