import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { getCreatorRevenueFunnel } from "@/features/analytics/services/revenue-analytics.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    audienceCustomer: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      findMany: vi.fn(),
    },
    digitalOrder: {
      findMany: vi.fn(),
    },
    dailyProfileStat: {
      findMany: vi.fn(),
    },
  },
}));

describe("Task 3: Audience CRM & Real Revenue Funnel Analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upserts audience customer deduplicating tags and incrementing LTV spend", async () => {
    vi.mocked(prisma.audienceCustomer.findUnique).mockResolvedValueOnce({
      id: "cust_1",
      tags: ["مشترك-نشرة"],
      totalSpent: 100,
    } as any);
    vi.mocked(prisma.audienceCustomer.upsert).mockResolvedValueOnce({
      id: "cust_1",
      email: "vip@example.com",
      tags: ["مشترك-نشرة", "مشتري-منتج"],
      totalSpent: 250,
      ordersCount: 2,
    } as any);

    const res = await upsertAudienceCustomer({
      creatorId: "creator_1",
      email: "VIP@Example.com",
      name: "خالد",
      tag: "مشتري-منتج",
      orderAmount: 150,
    });

    expect(res.totalSpent).toBe(250);
    expect(prisma.audienceCustomer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { creatorId_email: { creatorId: "creator_1", email: "vip@example.com" } },
        update: expect.objectContaining({
          tags: ["مشترك-نشرة", "مشتري-منتج"],
          totalSpent: { increment: 150 },
          ordersCount: { increment: 1 },
        }),
      })
    );
  });

  it("computes real conversion funnel, UTM source breakdown, and growth pct without dividing by zero", async () => {
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      { amount: 200, creatorNetAmount: 190, utmSource: "instagram", status: "PAID", isSandbox: false },
      { amount: 100, creatorNetAmount: 95, utmSource: "tiktok", status: "PAID", isSandbox: false },
      { amount: 150, creatorNetAmount: 0, utmSource: "tiktok", status: "PAID", isSandbox: true },
    ] as any);
    vi.mocked(prisma.dailyProfileStat.findMany).mockResolvedValueOnce([
      { views: 80 },
      { views: 120 },
    ] as any);

    const metrics = await getCreatorRevenueFunnel({
      creatorId: "creator_1",
      username: "ahmad",
      sinceDate: new Date("2026-11-15T00:00:00Z"),
      prevSinceDate: new Date("2026-11-01T00:00:00Z"),
      currentViews: 300,
    });

    expect(metrics.grossRevenue).toBe(300);
    expect(metrics.netRevenue).toBe(285);
    expect(metrics.paidOrdersCount).toBe(2);
    expect(metrics.conversionRatePct).toBe(0.7);
    expect(metrics.viewsGrowthPct).toBe(50);
    expect(metrics.utmBreakdown).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: "instagram", revenue: 200, orders: 1 }),
        expect.objectContaining({ source: "tiktok", revenue: 100, orders: 1 }),
      ])
    );
  });
});
