import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/shared/db";
import { getServerSession } from "next-auth";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { processPendingOutboxBatch } from "@/features/webhooks/server";
import { settleEscrowCommissions } from "@/features/affiliate/server/affiliate.service";
import { expireStalePendingBookings } from "@/features/appointments/server";
import {
  processPendingDripSequences,
  processAllCreatorsAbandonedRecovery,
} from "@/features/newsletter/server/email-drip.service";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server/checkout-recovery.service";
import { POST as dispatchWebhooksPost } from "@/app/api/cron/dispatch-webhooks/route";
import { POST as broadcastPost } from "@/app/api/settings/newsletter/broadcast/route";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    creatorSubscriber: { count: vi.fn(), findMany: vi.fn() },
    newsletterBroadcast: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    emailDripStep: { findMany: vi.fn() },
  },
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn(),
}));

vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/features/webhooks/server", () => ({
  processPendingOutboxBatch: vi.fn().mockResolvedValue({ processed: 2 }),
}));

vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  settleEscrowCommissions: vi.fn().mockResolvedValue(1),
}));

vi.mock("@/features/appointments/server", () => ({
  expireStalePendingBookings: vi.fn().mockResolvedValue(3),
}));

vi.mock("@/features/newsletter/server/email-drip.service", () => ({
  processPendingDripSequences: vi.fn().mockResolvedValue({ stepsEvaluated: 0, sentCount: 0 }),
  processAllCreatorsAbandonedRecovery: vi.fn().mockResolvedValue({ creatorsProcessed: 0, totalRecovered: 0 }),
}));

describe("Cron Deduplication, Recovery Claims & Broadcast Cursor Pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "cron_secret_123";
  });

  it("dispatch-webhooks runs only outbox, escrow, and expired bookings without drip or recovery", async () => {
    const req = new NextRequest("http://localhost:3000/api/cron/dispatch-webhooks", {
      method: "POST",
      headers: { authorization: "Bearer cron_secret_123" },
    });

    const res = await dispatchWebhooksPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(processPendingOutboxBatch).toHaveBeenCalledWith(50);
    expect(settleEscrowCommissions).toHaveBeenCalledTimes(1);
    expect(expireStalePendingBookings).toHaveBeenCalledTimes(1);
    expect(processPendingDripSequences).not.toHaveBeenCalled();
    expect(processAllCreatorsAbandonedRecovery).not.toHaveBeenCalled();
    expect(data.dripResult).toBeUndefined();
    expect(data.recoveryResult).toBeUndefined();
  });

  it("claims recoverySentAt atomically before sending, skips already-claimed, and reverts on failure", async () => {
    const order = (id: string, email: string) => ({
      id,
      buyerEmail: email,
      buyerPhone: null,
      amount: 50,
      currency: "SAR",
      creatorId: "cr_1",
      product: { title: "كتاب رقمي", creatorId: "cr_1" },
    });
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      order("ord_claimed", "skip@example.com"),
      order("ord_fail", "fail@example.com"),
      order("ord_ok", "ok@example.com"),
    ] as any);

    const callOrder: string[] = [];
    vi.mocked(prisma.digitalOrder.updateMany)
      .mockResolvedValueOnce({ count: 0 } as any) // ord_claimed already claimed
      .mockResolvedValueOnce({ count: 1 } as any) // ord_fail claimed
      .mockResolvedValueOnce({ count: 1 } as any) // ord_fail reverted
      .mockImplementationOnce((async () => {
        callOrder.push("claim");
        return { count: 1 };
      }) as any);

    vi.mocked(sendTransactionalEmail)
      .mockResolvedValueOnce({ sent: false, provider: "resend", error: "bounce" }) // ord_fail
      .mockImplementationOnce(async () => {
        callOrder.push("send");
        return { sent: true, provider: "console" };
      });

    const res = await processAbandonedCheckoutsRecovery({ creatorId: "cr_1", creatorUsername: "ahmad" });

    expect(res.sentCount).toBe(1);
    expect(callOrder).toEqual(["claim", "send"]);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(2);
    expect(prisma.digitalOrder.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "ord_claimed", recoverySentAt: null },
      data: { recoverySentAt: expect.any(Date) },
    });
    expect(prisma.digitalOrder.updateMany).toHaveBeenNthCalledWith(3, {
      where: { id: "ord_fail" },
      data: { recoverySentAt: null },
    });
  });

  it("stops recovery loop when 8000ms serverless deadline is exceeded", async () => {
    const nowSpy = vi.spyOn(Date, "now");
    let now = 2_000_000;
    nowSpy.mockImplementation(() => now);

    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      { id: "o1", buyerEmail: "a@x.com", buyerPhone: null, amount: 10, currency: "SAR", product: { title: "P1" } },
      { id: "o2", buyerEmail: "b@x.com", buyerPhone: null, amount: 10, currency: "SAR", product: { title: "P2" } },
    ] as any);
    vi.mocked(prisma.digitalOrder.updateMany).mockResolvedValue({ count: 1 } as any);
    vi.mocked(sendTransactionalEmail).mockImplementationOnce(async () => {
      now += 8500;
      return { sent: true, provider: "console" };
    });

    const res = await processAbandonedCheckoutsRecovery({ creatorId: "cr_1", creatorUsername: "ahmad" });
    nowSpy.mockRestore();

    expect(res.sentCount).toBe(1);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it("dispatches broadcast sequentially, stops immediately on failure without sending c@test.com, and avoids double-counting", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: "cr_1", email: "cr@x.com" } } as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      email: "cr@x.com",
      username: "ahmad",
      profile: { displayName: "أحمد" },
    } as any);
    vi.mocked(prisma.creatorSubscriber.count).mockResolvedValueOnce(3);
    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([
      { email: "a@test.com" },
      { email: "b@test.com" },
      { email: "c@test.com" },
    ] as any);

    vi.mocked(sendTransactionalEmail)
      .mockResolvedValueOnce({ sent: true, provider: "console" })
      .mockResolvedValueOnce({ sent: false, provider: "resend", error: "fail" });

    vi.mocked(prisma.newsletterBroadcast.create).mockImplementationOnce((async ({ data }: any) => ({
      id: "bc_partial_1",
      ...data,
    })) as any);

    const req = new NextRequest("http://localhost:3000/api/settings/newsletter/broadcast", {
      method: "POST",
      body: JSON.stringify({ subject: "تحديث", content: "محتوى النشرة" }),
    });

    const res = await broadcastPost(req);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(sendTransactionalEmail).toHaveBeenCalledTimes(2);
    expect(body.partial).toBe(true);
    expect(body.failedCount).toBe(1);
    expect(body.message).not.toContain("قبل مهلة الخادم");
    expect(body.broadcast.sentCount).toBe(1);
    expect(body.broadcast.status).toBe("PARTIAL");
    expect(body.broadcast.lastCursor).toBe("a@test.com");
  });

  it("resumes broadcast after lastCursor with zero re-sends and finalizes PARTIAL with 0 remaining active subscribers", async () => {
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "cr_1", email: "cr@x.com" } } as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      email: "cr@x.com",
      username: "ahmad",
      profile: { displayName: "أحمد" },
    } as any);
    vi.mocked(prisma.creatorSubscriber.count).mockResolvedValueOnce(3).mockResolvedValueOnce(3);
    vi.mocked(prisma.newsletterBroadcast.findUnique)
      .mockResolvedValueOnce({
        id: "bc_partial_1",
        creatorId: "cr_1",
        status: "PARTIAL",
        lastCursor: "a@test.com",
        sentCount: 1,
      } as any)
      .mockResolvedValueOnce({
        id: "bc_partial_2",
        creatorId: "cr_1",
        status: "PARTIAL",
        lastCursor: "c@test.com",
        sentCount: 3,
      } as any);
    vi.mocked(prisma.creatorSubscriber.findMany)
      .mockResolvedValueOnce([{ email: "b@test.com" }, { email: "c@test.com" }] as any)
      .mockResolvedValueOnce([]);
    vi.mocked(sendTransactionalEmail).mockResolvedValue({ sent: true, provider: "console" });
    vi.mocked(prisma.newsletterBroadcast.update).mockImplementation((async ({ data }: any) => ({
      id: "bc_partial_1",
      ...data,
    })) as any);

    const res1 = await broadcastPost(
      new NextRequest("http://localhost:3000/api/settings/newsletter/broadcast", {
        method: "POST",
        body: JSON.stringify({ subject: "تحديث", content: "محتوى", resumeBroadcastId: "bc_partial_1" }),
      })
    );
    const body1 = await res1.json();
    expect(res1.status).toBe(200);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(2);
    expect(body1.broadcast.sentCount).toBe(3);
    expect(body1.broadcast.status).toBe("SENT");
    expect(body1.completed).toBe(true);

    const res2 = await broadcastPost(
      new NextRequest("http://localhost:3000/api/settings/newsletter/broadcast", {
        method: "POST",
        body: JSON.stringify({ subject: "تحديث", content: "محتوى", resumeBroadcastId: "bc_partial_2" }),
      })
    );
    const body2 = await res2.json();
    expect(res2.status).toBe(200);
    expect(body2.completed).toBe(true);
    expect(body2.partial).toBe(false);
    expect(body2.broadcast.status).toBe("SENT");
  });

  it("stops sequential broadcast before recipient when 7500ms deadline is exceeded", async () => {
    const nowSpy = vi.spyOn(Date, "now");
    let now = 3_000_000;
    nowSpy.mockImplementation(() => now);
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: "cr_1", email: "cr@x.com" } } as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ email: "cr@x.com", username: "ahmad", profile: {} } as any);
    vi.mocked(prisma.creatorSubscriber.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([{ email: "a@t.com" }, { email: "b@t.com" }] as any);
    vi.mocked(sendTransactionalEmail).mockImplementationOnce(async () => {
      now += 7600;
      return { sent: true, provider: "console" };
    });
    vi.mocked(prisma.newsletterBroadcast.create).mockImplementationOnce((async ({ data }: any) => ({ id: "bc_to", ...data })) as any);

    const res = await broadcastPost(
      new NextRequest("http://localhost:3000/api/settings/newsletter/broadcast", {
        method: "POST",
        body: JSON.stringify({ subject: "تحديث", content: "محتوى" }),
      })
    );
    nowSpy.mockRestore();
    const body = await res.json();
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(body.partial).toBe(true);
    expect(body.message).toContain("قبل مهلة الخادم");
    expect(body.broadcast.lastCursor).toBe("a@t.com");
  });
});
