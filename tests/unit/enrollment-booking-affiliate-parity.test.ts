import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { afterMock } = vi.hoisted(() => ({ afterMock: vi.fn() }));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: afterMock };
});
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: vi.fn().mockResolvedValue({ authorized: true, user: { id: "admin_1", role: "ADMIN" } }),
}));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn().mockReturnValue(null) }));
vi.mock("@/features/payments/services/psp-adapters.service", () => ({
  createLivePspCheckoutSession: vi.fn().mockResolvedValue({ ok: true, checkoutUrl: "https://pay.test/1", providerTxId: "pay_live_1" }),
}));
vi.mock("@/features/appointments/server/calendar-trigger.service", () => ({
  triggerCalendarSyncAsync: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/appointments/server/booking-notifications.service", () => ({
  enqueueBookingWebhookTx: vi.fn().mockResolvedValue(undefined),
  dispatchBookingSideEffects: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewBooking: vi.fn().mockResolvedValue(undefined),
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/affiliate/server/creator-affiliate-conversion.helper", async (orig) => {
  const actual = await orig<typeof import("@/features/affiliate/server/creator-affiliate-conversion.helper")>();
  return { ...actual, recordAffiliateConversionIfAttributed: vi.fn().mockResolvedValue({ id: "conv_mock" }) };
});
vi.mock("@/shared/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    courseEnrollment: { findUnique: vi.fn(), upsert: vi.fn() },
    digitalProduct: { findUnique: vi.fn() },
    digitalOrder: { findMany: vi.fn().mockResolvedValue([]) },
    appointmentBooking: { findMany: vi.fn().mockResolvedValue([]) },
    userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
    payoutRequest: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn() },
    affiliateCommissionLog: {
      create: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      aggregate: vi.fn().mockResolvedValue({ _sum: { commissionAmount: 0 } }),
    },
    creatorLedgerEntry: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn().mockResolvedValue({ count: 0 }) },
    currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
    user: { findUnique: vi.fn() },
    consultationService: { findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn() },
  },
}));

import { prisma } from "@/shared/db";
import { provisionCourseEnrollment, verifyAndLoadCoursePortal, hashEnrollmentToken } from "@/features/courses/server/course-enrollment.service";
import { confirmPendingBookingAtomic } from "@/features/appointments/server/booking-capture.service";
import { triggerCalendarSyncAsync } from "@/features/appointments/server/calendar-trigger.service";
import { processSubscriptionCommission, settleEscrowCommissions } from "@/features/affiliate/server/affiliate.service";
import { computeBalanceWithDb } from "@/features/settings/server/payout-balance.helper";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate-conversion.helper";
import { POST as bookPost } from "@/app/api/bio/[username]/appointments/book/route";
import { PATCH as adminPayoutPatch } from "@/app/api/admin/payouts/route";

describe("Plan 4 Task 3: Course Renewal, Booking Lock/GCal, Affiliate Currency & Payouts", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rotates accessTokenHash on course enrollment renewal so returned rawToken verifies with verifyAndLoadCoursePortal", async () => {
    let persistedHash = hashEnrollmentToken("old_stale_token");
    (vi.mocked(prisma.courseEnrollment.findUnique) as any).mockImplementation(async (args: any) => {
      if (args.where?.productId_buyerEmail) {
        return { expiresAt: new Date(Date.now() + 5 * 86400_000), accessTokenHash: persistedHash } as any;
      }
      if (args.where?.accessTokenHash === persistedHash) {
        return { id: "enr_1", productId: "mem_1", status: "ACTIVE", expiresAt: new Date(Date.now() + 35 * 86400_000), completedLessonIds: [] } as any;
      }
      return null;
    });
    (vi.mocked(prisma.courseEnrollment.upsert) as any).mockImplementation(async (args: any) => {
      if (args.update?.accessTokenHash) persistedHash = args.update.accessTokenHash;
      return { id: "enr_1", productId: "mem_1", buyerEmail: "member@example.com", accessTokenHash: persistedHash, status: "ACTIVE", expiresAt: args.update.expiresAt } as any;
    });
    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValue({
      id: "mem_1", title: "عضوية", description: null, productType: "MEMBERSHIP", price: 99, currency: "SAR", isActive: true, courseModules: [],
    } as any);

    const res = await provisionCourseEnrollment({ productId: "mem_1", buyerEmail: "member@example.com", orderId: "ord_renew_2", productType: "MEMBERSHIP" });
    const portal = await verifyAndLoadCoursePortal("mem_1", res.rawToken);
    expect(persistedHash).toBe(hashEnrollmentToken(res.rawToken));
    expect(portal?.hasAccess).toBe(true);
  });

  it("acquires pg_advisory_xact_lock, rejects conflicted slots with SLOT_NO_LONGER_AVAILABLE, and schedules GCal sync via runInBackground", async () => {
    const expiredBooking = {
      id: "book_exp", creatorId: "creator_1", serviceId: "srv_1", clientName: "خالد", clientEmail: "k@example.com",
      clientPhone: null, startTime: new Date("2028-06-15T10:00:00.000Z"), endTime: new Date("2028-06-15T10:30:00.000Z"),
      amountPaid: 200, creatorNetAmount: 190, bufferMinutes: 0, isSandbox: false, status: "PENDING_PAYMENT",
      lockedUntil: new Date("2028-06-14T10:00:00.000Z"), meetingUrl: null,
      service: { title: "استشارة", currency: "SAR", bufferMinutes: 0 },
      creator: { email: "c@example.com", username: "c1", profile: { displayName: "C1", timezone: "UTC", whatsappAlertsEnabled: false } },
    };
    const conflictTx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(expiredBooking),
        findUnique: vi.fn().mockResolvedValue(expiredBooking),
        findMany: vi.fn().mockResolvedValue([{ id: "book_winner", startTime: expiredBooking.startTime, endTime: expiredBooking.endTime, status: "CONFIRMED", lockedUntil: null, bufferMinutes: 0 }]),
        update: vi.fn(),
      },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(conflictTx));

    await expect(confirmPendingBookingAtomic("pay_exp")).rejects.toThrow("SLOT_NO_LONGER_AVAILABLE");
    expect(conflictTx.$executeRawUnsafe).toHaveBeenCalledWith("SELECT pg_advisory_xact_lock(1001, hashtext($1))", "creator_1");
    expect(conflictTx.appointmentBooking.update).not.toHaveBeenCalled();

    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => { scheduled.push(fn); });
    const cleanTx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(expiredBooking),
        findUnique: vi.fn().mockResolvedValue(expiredBooking),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({ ...expiredBooking, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(cleanTx));

    const ok = await confirmPendingBookingAtomic("pay_ok");
    expect(ok?.alreadyConfirmed).toBe(false);
    for (const fn of scheduled) await fn();
    expect(triggerCalendarSyncAsync).toHaveBeenCalledTimes(1);
  });

  it("persists currency on AffiliateCommissionLog and normalizes non-SAR logs to SAR in payout balance", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ referredById: "ref_1" } as any);
    (vi.mocked(prisma.affiliateCommissionLog.create) as any).mockImplementationOnce(async ({ data }: any) => ({ id: "log_usd", ...data }));

    const created = await processSubscriptionCommission({
      invoiceId: "inv_usd_1", subscriptionId: "sub_1", buyerUserId: "buyer_1", invoiceAmount: 50, planSlug: "pro", currency: "USD",
    });
    expect((created as any).currency).toBe("USD");

    vi.mocked(prisma.affiliateCommissionLog.findMany).mockResolvedValueOnce([
      { id: "log_usd", referrerId: "ref_1", invoiceId: "inv_usd_1", planSlug: "pro", commissionAmount: 10, currency: "USD" },
    ] as any);
    vi.mocked(prisma.affiliateCommissionLog.updateMany).mockResolvedValueOnce({ count: 1 } as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(prisma));
    await settleEscrowCommissions();
    expect(prisma.creatorLedgerEntry.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: [expect.objectContaining({ amount: 10, currency: "USD" })] })
    );

    vi.mocked(prisma.affiliateCommissionLog.findMany).mockResolvedValueOnce([{ commissionAmount: 10, currency: "USD" }] as any);
    const balance = await computeBalanceWithDb(prisma as any, "ref_1");
    expect(balance.affiliateEarnings).toBe(37.51);
    expect(balance.totalEarnings).toBe(37.51);
  });

  it("gates SERVICE booking affiliate attribution on live paid bookings and marks AffiliateConversion PAID_OUT on payout transfer", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => { scheduled.push(fn); });

    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "creator_1", username: "ammar", email: "c@example.com", role: "PRO", isSuspended: false,
      profile: { displayName: "Ammar", isPublished: true, timezone: "UTC", whatsappAlertsEnabled: false },
    } as any);
    vi.mocked(prisma.userSubscription.findFirst).mockResolvedValue({ plan: { quotas: { allowAppointments: true, storeCommissionRate: 5 } } } as any);
    vi.mocked(prisma.consultationService.findFirst).mockResolvedValue({
      id: "srv_1", creatorId: "creator_1", title: "استشارة", price: 100, currency: "SAR", durationMinutes: 30, bufferMinutes: 0, meetingType: "ONLINE", isActive: true,
    } as any);
    const slotDate = new Date(Date.now() + 86_400_000);
    slotDate.setUTCHours(10, 0, 0, 0);
    const makeTx = () => ({
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      consultationService: { findFirst: vi.fn().mockResolvedValue({ id: "srv_1", durationMinutes: 30, bufferMinutes: 0, price: 100, currency: "SAR", meetingType: "ONLINE" }) },
      profile: { findUnique: vi.fn().mockResolvedValue({ timezone: "UTC" }) },
      availabilityRule: { findFirst: vi.fn().mockResolvedValue({ dayOfWeek: slotDate.getUTCDay(), startTime: "09:00", endTime: "17:00", slotMinutes: 30, isActive: true }) },
      availabilityException: { findFirst: vi.fn().mockResolvedValue(null) },
      appointmentBooking: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockImplementation(async ({ data }: any) => ({ id: "book_aff_1", ...data })) },
      userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
      creatorLedgerEntry: { upsert: vi.fn() },
    });

    vi.mocked(prisma.paymentGateway.findFirst).mockResolvedValueOnce({ code: "mada", isEnabled: true, isTestMode: true, feePercentage: 0, feeFixed: 0 } as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(makeTx()));
    const sbxRes = await bookPost(new NextRequest("http://localhost:3000/api/bio/ammar/appointments/book", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: "anlinks_ref=PARTNER20" },
      body: JSON.stringify({ serviceId: "srv_1", clientName: "فهد", clientEmail: "fahad@example.com", gatewayCode: "mada", startTime: slotDate.toISOString() }),
    }), { params: Promise.resolve({ username: "ammar" }) });
    expect(sbxRes.status).toBe(200);
    for (const fn of scheduled.splice(0)) await fn();
    expect(recordAffiliateConversionIfAttributed).not.toHaveBeenCalled();

    vi.mocked(prisma.paymentGateway.findFirst).mockResolvedValueOnce({ code: "mada", isEnabled: true, isTestMode: false, feePercentage: 0, feeFixed: 0 } as any);
    const liveTx = makeTx();
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb(liveTx));
    const liveRes = await bookPost(new NextRequest("http://localhost:3000/api/bio/ammar/appointments/book", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: "anlinks_ref=PARTNER20" },
      body: JSON.stringify({ serviceId: "srv_1", clientName: "فهد", clientEmail: "fahad@example.com", gatewayCode: "mada", startTime: slotDate.toISOString() }),
    }), { params: Promise.resolve({ username: "ammar" }) });
    expect(liveRes.status).toBe(200);
    expect(liveTx.appointmentBooking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ affiliateCode: "PARTNER20" }) }));

    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValueOnce({
      id: "pay_1", userId: "aff_user_1", amount: 50, currency: "SAR", status: "PENDING", transferReference: "SARIE-9", processedAt: null,
    } as any);
    vi.mocked(prisma.affiliateCommissionLog.findMany).mockResolvedValueOnce([{ commissionAmount: 50, currency: "SAR" }] as any);
    const convUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb({
      payoutRequest: { update: vi.fn().mockResolvedValue({ id: "pay_1", status: "TRANSFERRED", transferReference: "SARIE-9" }) },
      affiliateCommissionLog: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
      affiliateConversion: {
        findMany: vi.fn().mockResolvedValue([{ id: "conv_1", commissionAmount: 50, currency: "SAR" }]),
        updateMany: convUpdateMany,
      },
      financialAuditLog: { create: vi.fn().mockResolvedValue({}) },
    }));

    const patchRes = await adminPayoutPatch(new NextRequest("http://localhost/api/admin/payouts", {
      method: "PATCH",
      body: JSON.stringify({ payoutId: "pay_1", action: "TRANSFERRED" }),
    }));
    expect(patchRes.status).toBe(200);
    expect(convUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["conv_1"] } },
        data: expect.objectContaining({ status: "PAID_OUT" }),
      })
    );
  });
});
