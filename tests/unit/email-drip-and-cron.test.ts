import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { processPendingDripSequences } from "@/features/newsletter/server/email-drip.service";
import { POST as runCronPost } from "@/app/api/cron/marketing-automations/route";

vi.mock("@/shared/db", () => ({
  prisma: {
    emailDripStep: {
      findMany: vi.fn(),
    },
    creatorSubscriber: {
      findMany: vi.fn(),
    },
    emailDripDispatchLog: {
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    digitalOrder: {
      findMany: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/products/server/checkout-recovery.service", () => ({
  processAbandonedCheckoutsRecovery: vi.fn().mockResolvedValue({ eligibleCount: 0, sentCount: 0 }),
}));

vi.mock("@/features/courses/server/membership-renewal.service", () => ({
  processMembershipLifecycle: vi.fn().mockResolvedValue({ remindersSent: 0, expiredSuspended: 0 }),
}));

describe("Phase 12 Task 3: Email Drip Sequences & Marketing Cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "super_cron_secret_123";
  });

  it("dispatches eligible drip steps and skips already-logged subscribers cleanly", async () => {
    vi.mocked(prisma.emailDripStep.findMany).mockResolvedValueOnce([
      {
        id: "step_1",
        creatorId: "cr_1",
        delayDays: 3,
        subject: "نصائح مجانية بعد 3 أيام",
        body: "أهلاً بك في رحلتك!",
        creator: { username: "ahmad", profile: { displayName: "أحمد" } },
      },
    ] as any);

    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([
      { id: "sub_1", email: "user@example.com", name: "خالد" },
    ] as any);

    vi.mocked(prisma.emailDripDispatchLog.create).mockResolvedValueOnce({ id: "log_1" } as any);

    const res = await processPendingDripSequences();

    expect(res.sentCount).toBe(1);
    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "user@example.com",
        subject: "نصائح مجانية بعد 3 أيام",
      })
    );
    expect(prisma.emailDripDispatchLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { stepId: "step_1", subscriberId: "sub_1" },
      })
    );
  });

  it("rejects unauthorized Cron requests without matching CRON_SECRET", async () => {
    const req = new NextRequest("http://localhost:3000/api/cron/marketing-automations", {
      method: "POST",
      headers: { authorization: "Bearer wrong_secret" },
    });

    const res = await runCronPost(req);
    expect(res.status).toBe(401);
  });

  it("schedules daily Hobby-compatible cron jobs in vercel.json and high-frequency GitHub Actions triggers", () => {
    const vercelPath = path.resolve(__dirname, "../../vercel.json");
    const config = JSON.parse(fs.readFileSync(vercelPath, "utf-8")) as {
      crons?: Array<{ path?: string; schedule?: string }>;
    };

    const crons = config.crons ?? [];
    const paths = crons.map((c) => c.path);

    expect(paths).toContain("/api/cron/dispatch-webhooks");
    expect(paths).toContain("/api/cron/marketing-automations");

    for (const cron of crons) {
      expect(cron.schedule).toMatch(/^\d+\s+\d+\s+\*\s+\*\s+\*$/);
    }

    const ghCronPath = path.resolve(__dirname, "../../.github/workflows/cron.yml");
    const ghCronYaml = fs.readFileSync(ghCronPath, "utf-8");
    expect(ghCronYaml).toContain("/api/cron/dispatch-webhooks");
    expect(ghCronYaml).toContain("/api/cron/marketing-automations");
    expect(ghCronYaml).toContain("secrets.CRON_SECRET");
  });

  it("claims EmailDripDispatchLog before sending and skips P2002 duplicates without sending", async () => {
    const callOrder: string[] = [];
    vi.mocked(prisma.emailDripStep.findMany).mockResolvedValueOnce([
      {
        id: "step_1",
        creatorId: "cr_1",
        delayDays: 3,
        subject: "ترحيب",
        body: "محتوى الرسالة",
        creator: { username: "ahmad", profile: { displayName: "أحمد" } },
      },
    ] as any);
    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([
      { id: "sub_dup", email: "dup@example.com" },
      { id: "sub_ok", email: "ok@example.com" },
    ] as any);
    vi.mocked(prisma.emailDripDispatchLog.create)
      .mockRejectedValueOnce(Object.assign(new Error("Unique constraint"), { code: "P2002" }))
      .mockImplementationOnce((async () => {
        callOrder.push("claim");
        return { id: "log_ok" };
      }) as any);
    vi.mocked(sendTransactionalEmail).mockImplementationOnce(async () => {
      callOrder.push("send");
      return { sent: true, provider: "console" };
    });

    const res = await processPendingDripSequences();
    expect(res.sentCount).toBe(1);
    expect(callOrder).toEqual(["claim", "send"]);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it("rolls back EmailDripDispatchLog claim when sendTransactionalEmail fails or returns sent:false", async () => {
    vi.mocked(prisma.emailDripStep.findMany).mockResolvedValueOnce([
      {
        id: "step_1",
        creatorId: "cr_1",
        delayDays: 3,
        subject: "ترحيب",
        body: "محتوى الرسالة",
        creator: { username: "ahmad", profile: { displayName: "أحمد" } },
      },
    ] as any);
    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([
      { id: "sub_fail", email: "fail@example.com" },
    ] as any);
    vi.mocked(prisma.emailDripDispatchLog.create).mockResolvedValueOnce({ id: "log_fail" } as any);
    vi.mocked(sendTransactionalEmail).mockResolvedValueOnce({ sent: false, provider: "resend", error: "502" });
    vi.mocked(prisma.emailDripDispatchLog.deleteMany).mockResolvedValueOnce({ count: 1 } as any);

    const res = await processPendingDripSequences();
    expect(res.sentCount).toBe(0);
    expect(prisma.emailDripDispatchLog.deleteMany).toHaveBeenCalledWith({
      where: { stepId: "step_1", subscriberId: "sub_fail" },
    });
  });

  it("stops drip batch cleanly when 8000ms serverless deadline is reached", async () => {
    const nowSpy = vi.spyOn(Date, "now");
    let now = 1_000_000;
    nowSpy.mockImplementation(() => now);

    vi.mocked(prisma.emailDripStep.findMany).mockResolvedValueOnce([
      {
        id: "step_1",
        creatorId: "cr_1",
        delayDays: 1,
        subject: "رسالة",
        body: "محتوى الرسالة",
        creator: { username: "ahmad", profile: { displayName: "أحمد" } },
      },
    ] as any);
    vi.mocked(prisma.creatorSubscriber.findMany).mockResolvedValueOnce([
      { id: "sub_1", email: "one@example.com" },
      { id: "sub_2", email: "two@example.com" },
    ] as any);
    vi.mocked(prisma.emailDripDispatchLog.create).mockResolvedValue({ id: "log_x" } as any);
    vi.mocked(sendTransactionalEmail).mockImplementationOnce(async () => {
      now += 8500;
      return { sent: true, provider: "console" };
    });

    const res = await processPendingDripSequences();
    nowSpy.mockRestore();
    expect(res.sentCount).toBe(1);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it("isolates marketing-automations tasks with safeRun and returns HTTP 207 on partial errors", async () => {
    vi.mocked(prisma.emailDripStep.findMany).mockRejectedValueOnce(new Error("DB_DRIP_ERR"));
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([]);

    const req = new NextRequest("http://localhost:3000/api/cron/marketing-automations", {
      method: "POST",
      headers: { authorization: "Bearer super_cron_secret_123" },
    });

    const res = await runCronPost(req);
    expect(res.status).toBe(207);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.partialErrors).toEqual(expect.arrayContaining([expect.stringContaining("drip: DB_DRIP_ERR")]));
  });
});
