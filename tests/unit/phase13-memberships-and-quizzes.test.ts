import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { provisionCourseEnrollment } from "@/features/courses/server/course-enrollment.service";
import { processMembershipLifecycle } from "@/features/courses/server/membership-renewal.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    courseEnrollment: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue(undefined),
}));

describe("Phase 13 Task 2: Recurring Membership Lifecycle & Renewals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extends active MEMBERSHIP expiration by 30 days on top of remaining time when renewed", async () => {
    const existingFutureExpiry = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      expiresAt: existingFutureExpiry,
      status: "ACTIVE",
    } as any);

    (vi.mocked(prisma.courseEnrollment.upsert) as any).mockImplementationOnce(async (args: any) => ({
      id: "enr_1",
      expiresAt: args.update.expiresAt,
      status: "ACTIVE",
    }));

    const res = await provisionCourseEnrollment({
      productId: "mem_1",
      buyerEmail: "member@example.com",
      orderId: "ord_2",
      productType: "MEMBERSHIP",
    });

    const expectedMin = existingFutureExpiry.getTime() + 29 * 24 * 60 * 60 * 1000;
    expect((res.enrollment as any).expiresAt.getTime()).toBeGreaterThan(expectedMin);
  });

  it("sends renewal reminders for expiring memberships and marks expired ones EXPIRED", async () => {
    vi.mocked(prisma.courseEnrollment.findMany).mockResolvedValueOnce([
      {
        id: "enr_expiring",
        productId: "mem_1",
        buyerEmail: "vip@example.com",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        product: {
          title: "عضوية صناع المحتوى",
          price: 99,
          currency: "SAR",
          creatorId: "cr_1",
        },
      },
    ] as any);
    vi.mocked(prisma.courseEnrollment.update).mockResolvedValueOnce({ id: "enr_expiring" } as any);
    vi.mocked(prisma.courseEnrollment.updateMany).mockResolvedValueOnce({ count: 2 } as any);

    const summary = await processMembershipLifecycle();

    expect(summary.remindersSent).toBe(1);
    expect(summary.expiredSuspended).toBe(2);
  });
});
