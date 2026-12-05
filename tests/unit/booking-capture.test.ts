import { describe, it, expect, vi, beforeEach } from "vitest";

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

import { confirmPendingBookingAtomic } from "@/features/appointments/server/booking-capture.service";
import { captureStoreOrBookingPayment } from "@/features/payments/services/payment-capture.service";
import { notifyNewBooking } from "@/features/notifications/server/web-push.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { prisma } from "@/shared/db";

vi.mock("@/shared/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    digitalOrder: { findFirst: vi.fn() },
    nfcCardOrder: { findFirst: vi.fn() },
  },
}));

vi.mock("@/features/appointments/server/booking-notifications.service", () => ({
  enqueueBookingWebhookTx: vi.fn(),
  dispatchBookingSideEffects: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewBooking: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/appointments/server/calendar-trigger.service", () => ({
  triggerCalendarSyncAsync: vi.fn().mockResolvedValue(undefined),
}));

describe("Booking Capture Amount & Currency Verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const makePendingBooking = () => ({
    id: "book_1",
    creatorId: "creator_1",
    serviceId: "srv_1",
    clientName: "سارة أحمد",
    clientEmail: "sara@example.com",
    clientPhone: null,
    startTime: new Date("2028-06-15T10:00:00.000Z"),
    endTime: new Date("2028-06-15T10:30:00.000Z"),
    amountPaid: 200,
    creatorNetAmount: 190,
    isSandbox: false,
    status: "PENDING_PAYMENT",
    meetingUrl: "https://meet.jit.si/ANLinks-1",
    service: { title: "استشارة", currency: "SAR", meetingType: "ONLINE", meetingLocation: null },
    creator: { email: "creator@example.com", username: "creator", profile: { displayName: "Creator", timezone: "UTC", whatsappAlertsEnabled: false } },
  });

  it("throws WEBHOOK_CURRENCY_MISMATCH before confirming booking", async () => {
    const existing = makePendingBooking();
    const mockTx = {
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue({ ...existing, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(mockTx));

    await expect(
      confirmPendingBookingAtomic("pay_book_1", { paidAmount: 200, paidCurrency: "USD" })
    ).rejects.toThrow("WEBHOOK_CURRENCY_MISMATCH");

    expect(mockTx.appointmentBooking.update).not.toHaveBeenCalled();
  });

  it("throws WEBHOOK_AMOUNT_UNDERPAID before confirming booking", async () => {
    const existing = makePendingBooking();
    const mockTx = {
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue({ ...existing, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(mockTx));

    await expect(
      confirmPendingBookingAtomic("pay_book_1", { paidAmount: 50, paidCurrency: "SAR" })
    ).rejects.toThrow("WEBHOOK_AMOUNT_UNDERPAID");

    expect(mockTx.appointmentBooking.update).not.toHaveBeenCalled();
  });

  it("forwards expected amount/currency from captureStoreOrBookingPayment into booking capture", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValue(null);
    const existing = makePendingBooking();
    const mockTx = {
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue({ ...existing, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(mockTx));

    await expect(
      captureStoreOrBookingPayment("pay_book_1", { paidAmount: 100, paidCurrency: "SAR" })
    ).rejects.toThrow("WEBHOOK_AMOUNT_UNDERPAID");

    expect(mockTx.appointmentBooking.update).not.toHaveBeenCalled();
  });

  it("confirms booking when webhook amount and currency match", async () => {
    const existing = makePendingBooking();
    const mockTx = {
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue({ ...existing, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(mockTx));

    const res = await captureStoreOrBookingPayment("pay_book_1", { paidAmount: 200, paidCurrency: "SAR" });
    expect(res).toMatchObject({ kind: "APPOINTMENT", alreadyConfirmed: false });
    expect(mockTx.appointmentBooking.update).toHaveBeenCalledWith({
      where: { id: "book_1" },
      data: { status: "CONFIRMED", lockedUntil: null },
    });
  });

  it("schedules notifyNewBooking and upsertAudienceCustomer via runInBackground / after()", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    const existing = makePendingBooking();
    const mockTx = {
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue({ ...existing, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementation((cb: any) => cb(mockTx));

    await confirmPendingBookingAtomic("pay_book_1", { paidAmount: 200, paidCurrency: "SAR" });

    expect(afterMock).toHaveBeenCalledTimes(3);
    expect(notifyNewBooking).not.toHaveBeenCalled();
    expect(upsertAudienceCustomer).not.toHaveBeenCalled();

    for (const fn of scheduled) {
      await fn();
    }
    expect(notifyNewBooking).toHaveBeenCalledTimes(1);
    expect(upsertAudienceCustomer).toHaveBeenCalledTimes(1);
  });
});
