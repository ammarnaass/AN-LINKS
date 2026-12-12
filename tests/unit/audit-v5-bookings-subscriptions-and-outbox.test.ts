import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockPrisma,
  mockDispatchSideEffects,
  mockUpdateCreatorBookingStatus,
  mockRequireAdmin,
  mockGetServerSession,
} = vi.hoisted(() => ({
  mockPrisma: {
    appointmentBooking: { findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    consultationService: { findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    creatorWebhookEndpoint: { findMany: vi.fn() },
    webhookOutbox: { create: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
  mockDispatchSideEffects: vi.fn().mockResolvedValue(undefined),
  mockUpdateCreatorBookingStatus: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockGetServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/features/admin/server", async (orig) => {
  const actual = await orig<typeof import("@/features/admin/server")>();
  return {
    ...actual,
    requireAdminSession: mockRequireAdmin,
  };
});
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn().mockReturnValue(null),
}));
vi.mock("@/features/appointments/server/booking-notifications.service", async (orig) => {
  const actual = await orig<typeof import("@/features/appointments/server/booking-notifications.service")>();
  return {
    ...actual,
    dispatchBookingSideEffects: mockDispatchSideEffects,
  };
});
vi.mock("@/features/appointments/server", async (orig) => {
  const actual = await orig<typeof import("@/features/appointments/server")>();
  return {
    ...actual,
    dispatchBookingSideEffects: mockDispatchSideEffects,
    updateCreatorBookingStatus: mockUpdateCreatorBookingStatus,
  };
});
vi.mock("@/features/subscriptions/server/plan-quotas.helper", () => ({
  resolveCreatorPlanCommissionRate: vi.fn().mockResolvedValue(0),
}));
vi.mock("@/features/payments/server/settlement.service", () => ({
  calculateCommerceSettlement: vi.fn().mockReturnValue({
    platformCommission: 0,
    gatewayFeeAmount: 0,
    creatorNetAmount: 100,
  }),
}));

import { confirmPendingBookingAtomic } from "@/features/appointments/server/booking-capture.service";
import { enqueueBookingWebhookTx } from "@/features/appointments/server/booking-notifications.service";
import { verifyBookingOrHashManageToken } from "@/features/appointments/server/booking-lock.helper";
import { enqueueWebhookEvent } from "@/features/webhooks/server/webhook-outbox.service";
import { PATCH as adminBookingPatch } from "@/app/api/admin/bookings/route";
import { POST as aiCopilotPost } from "@/app/api/ai/copilot/route";

describe("Plan 7 Task 3: Live manageToken, Admin Cancel Email, Sub Expiry & Outbox Flush", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockPrisma));
  });

  it("includes verifiable manageToken in confirmPendingBookingAtomic dispatchBookingSideEffects", async () => {
    const startTime = new Date("2026-12-10T10:00:00Z");
    const endTime = new Date("2026-12-10T10:30:00Z");
    const pendingRow = {
      id: "bk_live_1",
      creatorId: "cr_1",
      serviceId: "svc_1",
      clientName: "Omar",
      clientEmail: "omar@example.com",
      clientPhone: null,
      clientNotes: null,
      clientTimezone: "Asia/Riyadh",
      status: "PENDING_PAYMENT",
      isSandbox: false,
      amountPaid: 100,
      paymentId: "pay_1",
      clientReferenceId: "ref_1",
      gatewayCode: "moyasar",
      meetingUrl: "https://meet.jit.si/ANLinks-1",
      startTime,
      endTime,
      manageTokenHash: "legacy_hash",
      service: { title: "Consult", durationMinutes: 30, price: 100, currency: "SAR", meetingType: "ONLINE" },
      creator: { email: "c@example.com", username: "cr", profile: { displayName: "CR", timezone: "Asia/Riyadh", whatsappAlertsEnabled: false } },
    };
    mockPrisma.appointmentBooking.findFirst.mockResolvedValueOnce(pendingRow);
    mockPrisma.appointmentBooking.findUnique.mockResolvedValueOnce(pendingRow);
    mockPrisma.appointmentBooking.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.appointmentBooking.update.mockResolvedValueOnce({
      id: "bk_live_1",
      serviceId: "svc_1",
      clientName: "Omar",
      clientEmail: "omar@example.com",
      clientPhone: null,
      clientNotes: null,
      clientTimezone: "Asia/Riyadh",
      status: "CONFIRMED",
      isSandbox: false,
      amountPaid: 100,
      meetingUrl: "https://meet.jit.si/ANLinks-1",
      startTime,
      endTime,
      manageTokenHash: "legacy_hash",
    });

    await confirmPendingBookingAtomic("pay_1");

    expect(mockDispatchSideEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "confirmed",
        bookingId: "bk_live_1",
        manageToken: expect.any(String),
      })
    );
    const token = mockDispatchSideEffects.mock.calls[0][0].manageToken as string;
    expect(token.length).toBeGreaterThan(16);
    expect(
      verifyBookingOrHashManageToken(token, "legacy_hash", { id: "bk_live_1", clientEmail: "omar@example.com" })
    ).toBe(true);
  });

  it("dispatches cancellation notifications when Admin cancels a booking via PATCH /api/admin/bookings", async () => {
    mockRequireAdmin.mockResolvedValueOnce({ authorized: true, user: { id: "admin_1" } });
    mockPrisma.appointmentBooking.findUnique.mockResolvedValueOnce({
      creatorId: "cr_1",
      service: { title: "Consult", meetingType: "ONLINE", meetingLocation: null },
      creator: { email: "c@example.com", username: "cr", profile: { displayName: "CR", timezone: "Asia/Riyadh", whatsappAlertsEnabled: false } },
    });
    mockUpdateCreatorBookingStatus.mockResolvedValueOnce({
      id: "bk_adm_1",
      clientName: "Lina",
      clientEmail: "lina@example.com",
      clientPhone: null,
      meetingUrl: null,
      startTime: new Date(),
      endTime: new Date(),
    });

    const res = await adminBookingPatch(
      new NextRequest("https://anlinks.dev/api/admin/bookings", {
        method: "PATCH",
        body: JSON.stringify({ bookingId: "bk_adm_1", action: "cancel", cancelReason: "Admin action" }),
      })
    );
    expect(res.status).toBe(200);
    expect(mockDispatchSideEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "cancelled",
        bookingId: "bk_adm_1",
      })
    );
  });

  it("enforces active non-expired subscription check on /api/ai/copilot and fails closed on booking webhooks when null", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_exp", role: "USER" } });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce(null);

    const aiRes = await aiCopilotPost(
      new NextRequest("https://anlinks.dev/api/ai/copilot", {
        method: "POST",
        body: JSON.stringify({ action: "bio", bio: "test" }),
      })
    );
    expect(aiRes.status).toBe(403);
    expect(mockPrisma.userSubscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "u_exp",
          OR: expect.any(Array),
        }),
      })
    );

    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce(null);
    await enqueueBookingWebhookTx(mockPrisma as never, "cr_free", "booking.confirmed", { ok: true });
    expect(mockPrisma.creatorWebhookEndpoint.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.webhookOutbox.create).not.toHaveBeenCalled();
  });

  it("flushes outbox best-effort immediately after enqueueWebhookEvent", async () => {
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce({
      plan: { quotas: { allowOutgoingWebhooks: true } },
    });
    mockPrisma.creatorWebhookEndpoint.findMany.mockResolvedValueOnce([
      { id: "ep_1", url: "https://hooks.example.com/1", secretEncrypted: "sec" },
    ]);
    mockPrisma.webhookOutbox.create.mockResolvedValueOnce({ id: "out_1" });
    mockPrisma.webhookOutbox.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.webhookOutbox.findMany.mockResolvedValueOnce([]);

    await enqueueWebhookEvent({ creatorId: "cr_pro", event: "order.completed", payload: { orderId: "o1" } });
    await new Promise((r) => setTimeout(r, 15));

    expect(mockPrisma.webhookOutbox.findMany).toHaveBeenCalled();
  });
});
