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

  it("schedules /api/cron/marketing-automations and /api/cron/dispatch-webhooks in vercel.json", () => {
    const vercelPath = path.resolve(__dirname, "../../vercel.json");
    const config = JSON.parse(fs.readFileSync(vercelPath, "utf-8")) as {
      crons?: Array<{ path?: string; schedule?: string }>;
    };

    const crons = config.crons ?? [];
    const paths = crons.map((c) => c.path);

    expect(paths).toContain("/api/cron/dispatch-webhooks");
    expect(paths).toContain("/api/cron/marketing-automations");

    for (const cron of crons) {
      expect(cron.schedule).toMatch(/^(\S+\s+){4}\S+$/);
    }
  });
});
