import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockGetServerSession } = vi.hoisted(() => ({
  mockPrisma: {
    user: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), groupBy: vi.fn() },
    link: { count: vi.fn(), findMany: vi.fn() },
    dailyLinkStat: { aggregate: vi.fn(), findMany: vi.fn() },
    dailyProfileStat: { aggregate: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
    digitalOrder: { groupBy: vi.fn(), findMany: vi.fn() },
    appointmentBooking: { findMany: vi.fn(), groupBy: vi.fn() },
    currencyConfig: { findMany: vi.fn() },
    financialInvoice: { groupBy: vi.fn(), findMany: vi.fn() },
    userSubscription: { count: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() },
    linkClick: { findMany: vi.fn() },
  },
  mockGetServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/features/analytics/server/analytics-breakdown.service", () => ({
  aggregateAnalyticsBreakdowns: vi.fn().mockResolvedValue({
    trafficSources: [],
    countries: [],
    devices: [],
    utmClicks: [],
  }),
}));

import { getCreatorRevenueFunnel } from "@/features/analytics/server/revenue-analytics.service";
import { getPlatformAnalyticsData } from "@/features/admin/server/admin-analytics.service";
import { GET as analyticsGet } from "@/app/api/analytics/route";

describe("Plan 6 Task 4: Multi-Currency Normalized Analytics, Booking Revenue & Locale Labels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.currencyConfig.findMany.mockResolvedValue([
      { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ]);
  });

  it("normalizes mixed-currency DigitalOrders + paid AppointmentBookings into primaryCurrency in getCreatorRevenueFunnel", async () => {
    mockPrisma.digitalOrder.groupBy.mockResolvedValueOnce([
      { currency: "SAR", utmSource: "instagram", _sum: { amount: 200, creatorNetAmount: 190 }, _count: { _all: 2 } },
      { currency: "USD", utmSource: "instagram", _sum: { amount: 20, creatorNetAmount: 18 }, _count: { _all: 1 } },
    ]);
    mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([
      { amountPaid: 150, creatorNetAmount: 135, service: { currency: "SAR" } },
      { amountPaid: 10, creatorNetAmount: 9, service: { currency: "USD" } },
    ]);
    mockPrisma.dailyProfileStat.aggregate.mockResolvedValueOnce({ _sum: { views: 100 } });

    const funnel = await getCreatorRevenueFunnel({
      creatorId: "creator_1",
      username: "ahmad",
      sinceDate: new Date("2026-11-20T00:00:00Z"),
      prevSinceDate: new Date("2026-11-05T00:00:00Z"),
      currentViews: 100,
    });

    // SAR orders: 200 + USD orders (20 * 3.75 = 75) + SAR booking (150) + USD booking (10 * 3.75 = 37.5) = 462.5
    // Net: 190 + (18 * 3.75 = 67.5) + 135 + (9 * 3.75 = 33.75) = 426.25
    expect(funnel.primaryCurrency).toBe("SAR");
    expect(funnel.grossRevenue).toBe(462.5);
    expect(funnel.netRevenue).toBe(426.25);
    expect(funnel.paidOrdersCount).toBe(5);
    expect(funnel.utmBreakdown.find((u) => u.source === "instagram")?.revenue).toBe(275);
  });

  it("includes paid AppointmentBookings in admin topCreators revenue and sorts revenue-first", async () => {
    mockPrisma.user.count.mockResolvedValue(2);
    mockPrisma.link.count.mockResolvedValue(5);
    mockPrisma.dailyLinkStat.aggregate.mockResolvedValue({ _sum: { clicks: 10 } });
    mockPrisma.dailyProfileStat.aggregate.mockResolvedValue({ _sum: { views: 1000 } });
    mockPrisma.userSubscription.count.mockResolvedValue(1);
    mockPrisma.userSubscription.groupBy.mockResolvedValue([]);
    mockPrisma.financialInvoice.groupBy.mockResolvedValue([]);
    mockPrisma.financialInvoice.findMany.mockResolvedValue([]);
    mockPrisma.dailyLinkStat.findMany.mockResolvedValue([]);
    mockPrisma.user.groupBy.mockResolvedValue([]);
    mockPrisma.dailyProfileStat.groupBy.mockResolvedValueOnce([
      { username: "views_only", _sum: { views: 2000 } },
      { username: "booking_earner", _sum: { views: 150 } },
    ]);
    mockPrisma.digitalOrder.groupBy.mockResolvedValueOnce([]);
    mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([
      { creatorId: "c_book", amountPaid: 100, service: { currency: "USD" } },
    ]);
    mockPrisma.user.findMany.mockResolvedValueOnce([
      { id: "c_views", username: "views_only", profile: { displayName: "Views Only" }, _count: { links: 3 } },
      { id: "c_book", username: "booking_earner", profile: { displayName: "Booking Pro" }, _count: { links: 2 } },
    ]);

    const data = await getPlatformAnalyticsData({ locale: "en" });

    expect(data.topCreators[0].username).toBe("booking_earner");
    expect(data.topCreators[0].revenue).toBe(375);
    expect(data.chartData[0].date).toMatch(/[A-Za-z]/);
  });

  it("formats /api/analytics?locale=en chart date labels in English", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "creator_1" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ username: "ahmad" });
    mockPrisma.dailyProfileStat.findMany.mockResolvedValueOnce([]);
    mockPrisma.link.findMany.mockResolvedValueOnce([]);
    mockPrisma.dailyLinkStat.aggregate.mockResolvedValueOnce({ _sum: { clicks: 0 } });
    mockPrisma.digitalOrder.groupBy.mockResolvedValueOnce([]);
    mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([]);
    mockPrisma.dailyProfileStat.aggregate.mockResolvedValueOnce({ _sum: { views: 0 } });

    const res = await analyticsGet(new NextRequest("http://localhost/api/analytics?range=7&locale=en"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.analytics.chartData).toHaveLength(7);
    expect(body.analytics.chartData[0].date).toMatch(/[A-Za-z]/);
    expect(body.analytics.chartData[0].date).not.toMatch(/[\u0600-\u06FF]/);
  });
});
