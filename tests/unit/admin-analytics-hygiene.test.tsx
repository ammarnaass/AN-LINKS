import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/shared/i18n";
import { resolveCurrencySpec } from "@/shared/lib/money";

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
  userSubscriptionGroupBy: vi.fn(),
  digitalOrderGroupBy: vi.fn(),
  appointmentBookingFindMany: vi.fn(),
  currencyConfigFindMany: vi.fn(),
  queryRaw: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { count: mocks.userCount, findMany: mocks.userFindMany, groupBy: mocks.userGroupBy },
    link: { count: mocks.linkCount },
    dailyLinkStat: { aggregate: mocks.dailyLinkStatAggregate, findMany: mocks.dailyLinkStatFindMany },
    dailyProfileStat: { aggregate: mocks.dailyProfileStatAggregate, groupBy: mocks.dailyProfileStatGroupBy },
    financialInvoice: { groupBy: mocks.financialInvoiceGroupBy, findMany: mocks.financialInvoiceFindMany },
    userSubscription: { count: mocks.userSubscriptionCount, groupBy: mocks.userSubscriptionGroupBy },
    digitalOrder: { groupBy: mocks.digitalOrderGroupBy },
    appointmentBooking: { findMany: mocks.appointmentBookingFindMany },
    currencyConfig: { findMany: mocks.currencyConfigFindMany },
    $queryRaw: mocks.queryRaw,
  },
}));

import { getPlatformAnalyticsData } from "@/features/admin/server/admin-analytics.service";
import { AdminAnalyticsTab } from "@/features/admin/components/AdminAnalyticsTab";

describe("Admin Overview Analytics Hygiene — Zero Demo & Zero Sandbox Leakage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userCount.mockResolvedValue(2);
    mocks.linkCount.mockResolvedValue(4);
    mocks.dailyLinkStatAggregate.mockResolvedValue({ _sum: { clicks: 10 } });
    mocks.dailyProfileStatAggregate.mockResolvedValue({ _sum: { views: 25 } });
    mocks.dailyLinkStatFindMany.mockResolvedValue([]);
    mocks.dailyProfileStatGroupBy.mockResolvedValue([]);
    mocks.financialInvoiceGroupBy.mockResolvedValue([]);
    mocks.financialInvoiceFindMany.mockResolvedValue([]);
    mocks.userSubscriptionCount.mockResolvedValue(0);
    mocks.userSubscriptionGroupBy.mockResolvedValue([]);
    mocks.digitalOrderGroupBy.mockResolvedValue([]);
    mocks.appointmentBookingFindMany.mockResolvedValue([]);
    mocks.userFindMany.mockResolvedValue([]);
    mocks.queryRaw.mockResolvedValue([]);
    mocks.currencyConfigFindMany.mockResolvedValue([
      { ...resolveCurrencySpec("USD"), isBaseCurrency: true },
      { ...resolveCurrencySpec("SAR"), isBaseCurrency: false },
    ]);
  });

  it("excludes seeded users/traffic and sandbox transactions by default in getPlatformAnalyticsData", async () => {
    mocks.userSubscriptionGroupBy.mockResolvedValue([
      { currency: "USD", billingCycle: "MONTHLY", _sum: { amountPaid: 28 } },
    ]);
    mocks.financialInvoiceGroupBy.mockResolvedValue([]);

    const data = await getPlatformAnalyticsData({ locale: "en" });

    expect(data.reportingCurrency).toBe("USD");
    expect(data.mrr).toBe(28);
    expect(data.mrrGrowthRate).toBeNull();
    expect(data.includesDemoData).toBe(false);

    expect(mocks.userCount).toHaveBeenCalledWith({
      where: expect.objectContaining({ isDeleted: false, isSeeded: false }),
    });
    expect(mocks.dailyProfileStatAggregate).toHaveBeenCalledWith({
      where: { isSeeded: false },
      _sum: { views: true },
    });
    expect(mocks.dailyLinkStatAggregate).toHaveBeenCalledWith({
      where: { isSeeded: false },
      _sum: { clicks: true },
    });
    expect(mocks.userSubscriptionGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isSandbox: false,
          user: expect.objectContaining({ isDeleted: false, isSeeded: false }),
        }),
      })
    );
    expect(mocks.financialInvoiceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isSandbox: false },
      })
    );
  });

  it("allows admins to explicitly opt into demo and sandbox data when requested", async () => {
    const data = await getPlatformAnalyticsData({
      locale: "ar",
      includeSandbox: true,
      includeSeeded: true,
    });

    expect(data.includesDemoData).toBe(true);
    expect(mocks.userCount).toHaveBeenCalledWith({
      where: { isDeleted: false },
    });
    expect(mocks.financialInvoiceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      })
    );
  });

  it("renders AdminAnalyticsTab with official USD currency and dash growth badge when baseline is empty", () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <AdminAnalyticsTab
          data={{
            mrr: 42,
            mrrGrowthRate: null,
            reportingCurrency: "USD",
            includesDemoData: false,
            totalUsers: 3,
            activeUsers: 3,
            proSubscribersCount: 1,
            totalPlatformClicks: 10,
            totalPlatformViews: 25,
            totalLinks: 5,
            chartData: [{ date: "Dec 17", revenue: 42, users: 1, clicks: 10 }],
            topCreators: [
              {
                id: "u1",
                username: "real_creator",
                displayName: "Real Creator",
                linksCount: 5,
                viewsCount: 25,
                revenue: 42,
              },
            ],
            recentTransactions: [],
          }}
        />
      </I18nProvider>
    );

    expect(html).not.toContain("ر.س");
    expect(html).not.toContain("+100%");
    expect(html).toContain((42).toLocaleString("ar-SA"));
    expect(html).toContain("$");
    expect(html).toContain("— ");
  });
});
