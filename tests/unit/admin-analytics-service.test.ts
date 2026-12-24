import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  userCount: vi.fn(),
  userFindMany: vi.fn(),
  userGroupBy: vi.fn(),
  linkCount: vi.fn(),
  dailyLinkStatAggregate: vi.fn(),
  dailyLinkStatFindMany: vi.fn(),
  dailyProfileStatAggregate: vi.fn(),
  dailyProfileStatGroupBy: vi.fn(),
  financialInvoiceGroupBy: vi.fn(),
  financialInvoiceFindMany: vi.fn(),
  userSubscriptionCount: vi.fn(),
  digitalOrderGroupBy: vi.fn(),
  currencyConfigFindMany: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { count: mocks.userCount, findMany: mocks.userFindMany, groupBy: mocks.userGroupBy },
    link: { count: mocks.linkCount },
    dailyLinkStat: { aggregate: mocks.dailyLinkStatAggregate, findMany: mocks.dailyLinkStatFindMany },
    dailyProfileStat: { aggregate: mocks.dailyProfileStatAggregate, groupBy: mocks.dailyProfileStatGroupBy },
    financialInvoice: { groupBy: mocks.financialInvoiceGroupBy, findMany: mocks.financialInvoiceFindMany },
    userSubscription: { count: mocks.userSubscriptionCount },
    digitalOrder: { groupBy: mocks.digitalOrderGroupBy },
    currencyConfig: { findMany: mocks.currencyConfigFindMany },
  },
}));

import { getPlatformAnalyticsData } from "@/features/admin/server/admin-analytics.service";

describe("Admin Analytics Service — Multi-Currency SAR & Top Creators Ranking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userCount.mockResolvedValue(50);
    mocks.linkCount.mockResolvedValue(120);
    mocks.dailyLinkStatAggregate.mockResolvedValue({ _sum: { clicks: 500 } });
    mocks.dailyProfileStatAggregate.mockResolvedValue({ _sum: { views: 2000 } });
    mocks.dailyLinkStatFindMany.mockResolvedValue([]);
    mocks.userGroupBy.mockResolvedValue([]);
    mocks.financialInvoiceFindMany.mockResolvedValue([]);
    mocks.userSubscriptionCount.mockResolvedValue(7);
    mocks.currencyConfigFindMany.mockResolvedValue([
      { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ]);
  });

  it("normalizes multi-currency MRR, growth, chart revenue, and creator revenue into SAR", async () => {
    const today = new Date();
    mocks.financialInvoiceGroupBy
      .mockResolvedValueOnce([
        { currency: "SAR", _sum: { amountTotal: 100 } },
        { currency: "USD", _sum: { amountTotal: 20 } },
      ])
      .mockResolvedValueOnce([{ currency: "USD", _sum: { amountTotal: 20 } }])
      .mockResolvedValueOnce([
        { createdAt: today, currency: "SAR", _sum: { amountTotal: 50 } },
        { createdAt: today, currency: "USD", _sum: { amountTotal: 10 } },
      ]);

    mocks.dailyProfileStatGroupBy.mockResolvedValue([{ username: "old_top", _sum: { views: 900 } }]);
    mocks.digitalOrderGroupBy.mockResolvedValue([{ creatorId: "c-old", currency: "USD", _sum: { amount: 100 } }]);
    mocks.userFindMany.mockResolvedValue([
      { id: "c-old", username: "old_top", profile: { displayName: "Top Creator" }, _count: { links: 5 } },
    ]);

    const data = await getPlatformAnalyticsData();

    expect(data.mrr).toBe(175);
    expect(data.mrrGrowthRate).toBe(133);
    expect(data.chartData[data.chartData.length - 1].revenue).toBe(87.5);
    expect(data.topCreators[0].revenue).toBe(375);
    expect(data.topCreators[0].viewsCount).toBe(900);
    expect(mocks.userSubscriptionCount).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: { in: ["ACTIVE", "TRIAL"] },
        plan: { slug: { not: "free" } },
      }),
    });
  });

  it("ranks topCreators by real views and SAR revenue even when they are not among the 5 newest users", async () => {
    mocks.financialInvoiceGroupBy.mockResolvedValue([]);
    mocks.dailyProfileStatGroupBy
      .mockResolvedValueOnce([
        { username: "creator_views", _sum: { views: 1500 } },
        { username: "creator_rev", _sum: { views: 200 } },
      ])
      .mockResolvedValue([]);
    mocks.digitalOrderGroupBy.mockResolvedValue([
      { creatorId: "id-rev", currency: "USD", _sum: { amount: 100 } },
      { creatorId: "id-views", currency: "SAR", _sum: { amount: 50 } },
    ]);
    mocks.userFindMany.mockResolvedValue([
      { id: "id-new-1", username: "newest_1", profile: { displayName: "New 1" }, _count: { links: 1 } },
      { id: "id-rev", username: "creator_rev", profile: { displayName: "Rev King" }, _count: { links: 4 } },
      { id: "id-views", username: "creator_views", profile: { displayName: "Views Queen" }, _count: { links: 8 } },
    ]);

    const data = await getPlatformAnalyticsData();

    expect(mocks.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ OR: expect.any(Array) }),
      })
    );
    expect(data.topCreators.map((c) => c.username)).toEqual(["creator_rev", "creator_views", "newest_1"]);
    expect(data.topCreators[0].revenue).toBe(375);
    expect(data.topCreators[1].viewsCount).toBe(1500);
  });

  it("degrades gracefully when a secondary Prisma aggregation rejects", async () => {
    mocks.financialInvoiceGroupBy.mockResolvedValue([]);
    mocks.dailyProfileStatGroupBy.mockRejectedValueOnce(new Error("transient timeout"));
    mocks.digitalOrderGroupBy.mockResolvedValue([]);
    mocks.userFindMany.mockResolvedValue([]);

    const data = await getPlatformAnalyticsData();

    expect(data.totalUsers).toBe(50);
    expect(data.topCreators).toEqual([]);
    expect(data.chartData).toHaveLength(14);
  });
});
