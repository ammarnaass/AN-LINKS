import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const {
  mockUserCount,
  mockUserFindMany,
  mockUserGroupBy,
  mockLinkCount,
  mockDailyLinkStatAggregate,
  mockDailyLinkStatFindMany,
  mockDailyProfileStatAggregate,
  mockDailyProfileStatFindMany,
  mockDailyProfileStatGroupBy,
  mockFinancialInvoiceAggregate,
  mockFinancialInvoiceGroupBy,
  mockFinancialInvoiceFindMany,
  mockUserSubscriptionCount,
  mockDigitalOrderGroupBy,
  mockReportGroupBy,
  mockSecurityAuditFindMany,
} = vi.hoisted(() => ({
  mockUserCount: vi.fn(),
  mockUserFindMany: vi.fn(),
  mockUserGroupBy: vi.fn(),
  mockLinkCount: vi.fn(),
  mockDailyLinkStatAggregate: vi.fn(),
  mockDailyLinkStatFindMany: vi.fn(),
  mockDailyProfileStatAggregate: vi.fn(),
  mockDailyProfileStatFindMany: vi.fn(),
  mockDailyProfileStatGroupBy: vi.fn(),
  mockFinancialInvoiceAggregate: vi.fn(),
  mockFinancialInvoiceGroupBy: vi.fn(),
  mockFinancialInvoiceFindMany: vi.fn(),
  mockUserSubscriptionCount: vi.fn(),
  mockDigitalOrderGroupBy: vi.fn(),
  mockReportGroupBy: vi.fn(),
  mockSecurityAuditFindMany: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      count: mockUserCount,
      findMany: mockUserFindMany,
      groupBy: mockUserGroupBy,
    },
    link: { count: mockLinkCount },
    dailyLinkStat: {
      aggregate: mockDailyLinkStatAggregate,
      findMany: mockDailyLinkStatFindMany,
    },
    dailyProfileStat: {
      aggregate: mockDailyProfileStatAggregate,
      findMany: mockDailyProfileStatFindMany,
      groupBy: mockDailyProfileStatGroupBy,
    },
    financialInvoice: {
      aggregate: mockFinancialInvoiceAggregate,
      groupBy: mockFinancialInvoiceGroupBy,
      findMany: mockFinancialInvoiceFindMany,
    },
    userSubscription: { count: mockUserSubscriptionCount },
    digitalOrder: { groupBy: mockDigitalOrderGroupBy },
    report: { groupBy: mockReportGroupBy },
    securityAuditLog: { findMany: mockSecurityAuditFindMany },
    currencyConfig: { findMany: vi.fn().mockResolvedValue([{ code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true }, { code: "USD", exchangeRateToUSD: 1.0 }]) },
  },
}));

import {
  getPlatformAnalyticsData,
  getAdminUsersList,
} from "@/features/admin/server/admin.service";
import * as adminDefaults from "@/features/admin/server/admin.defaults";
import { PlanQuotasSubTab } from "@/features/admin/components/payments/tabs/PlanQuotasSubTab";
import { AdminSubscriptionPlanItem } from "@/features/admin/types/admin.types";

describe("Admin Live Analytics, User Pagination, Defaults Purge & Plan Quotas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("computes real MRR, growth, subscribers, chart revenue/users, and creator views from Prisma", async () => {
    const today = new Date();
    mockUserCount.mockResolvedValueOnce(120).mockResolvedValueOnce(115);
    mockLinkCount.mockResolvedValue(480);
    mockDailyLinkStatAggregate.mockResolvedValue({ _sum: { clicks: 9200 } });
    mockDailyProfileStatAggregate.mockResolvedValue({ _sum: { views: 25000 } });
    mockUserSubscriptionCount.mockResolvedValue(18);
    mockDailyProfileStatFindMany.mockResolvedValue([{ date: today, views: 320 }]);
    mockDailyLinkStatFindMany.mockResolvedValue([{ date: today, clicks: 85 }]);
    mockFinancialInvoiceGroupBy
      .mockResolvedValueOnce([{ currency: "SAR", _sum: { amountTotal: 2450 } }])
      .mockResolvedValueOnce([{ currency: "SAR", _sum: { amountTotal: 1000 } }])
      .mockResolvedValueOnce([{ createdAt: today, currency: "SAR", _sum: { amountTotal: 590 } }]);
    mockUserGroupBy.mockResolvedValue([{ createdAt: today, _count: { _all: 4 } }]);
    mockUserFindMany.mockResolvedValue([
      {
        id: "u-1",
        username: "creator_pro",
        profile: { displayName: "صانع محتوى", avatarUrl: null },
        _count: { links: 7 },
      },
    ]);
    mockDailyProfileStatGroupBy.mockResolvedValue([
      { username: "creator_pro", _sum: { views: 940 } },
    ]);
    mockDigitalOrderGroupBy.mockResolvedValue([
      { creatorId: "u-1", currency: "SAR", _sum: { amount: 750 } },
    ]);
    mockFinancialInvoiceFindMany.mockResolvedValue([
      {
        id: "inv-1",
        invoiceNumber: "INV-2026-0042",
        amountTotal: 79,
        currency: "SAR",
        gatewayCode: "mada",
        billingCycle: "MONTHLY",
        status: "PAID",
        createdAt: today,
        user: { username: "creator_pro", email: "c@anlinks.dev", profile: { displayName: "صانع محتوى" } },
      },
    ]);

    const data = await getPlatformAnalyticsData();

    expect(data.mrr).toBe(2450);
    expect(data.mrrGrowthRate).toBe(145);
    expect(data.proSubscribersCount).toBe(18);
    expect(data.totalUsers).toBe(120);
    expect(data.activeUsers).toBe(115);
    expect(data.totalLinks).toBe(480);
    expect(data.totalPlatformClicks).toBe(9200);
    expect(data.totalPlatformViews).toBe(25000);

    const lastBucket = data.chartData[data.chartData.length - 1];
    expect(lastBucket.revenue).toBe(590);
    expect(lastBucket.users).toBe(4);
    expect(lastBucket.clicks).toBe(85);

    expect(data.topCreators[0].viewsCount).toBe(940);
    expect(data.topCreators[0].revenue).toBe(750);
    expect(data.recentTransactions).toHaveLength(1);
    expect(data.recentTransactions[0].transactionNumber).toBe("INV-2026-0042");
  });

  it("supports bounded pagination on getAdminUsersList while remaining array-compatible", async () => {
    const createdAt = new Date("2026-10-01T00:00:00Z");
    mockSecurityAuditFindMany.mockResolvedValue([]);
    mockUserFindMany.mockResolvedValue([
      {
        id: "u-2",
        email: "ammar@anlinks.dev",
        username: "ammar",
        role: "USER",
        isSuspended: false,
        createdAt,
        profile: { displayName: "Ammar", location: "Riyadh" },
        _count: { links: 3 },
      },
    ]);
    mockUserCount.mockResolvedValue(25);
    mockReportGroupBy.mockResolvedValue([{ username: "ammar", _count: { _all: 1 } }]);

    const result = await getAdminUsersList({ search: "ammar", page: 2, pageSize: 10 });

    expect(mockUserFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 })
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(1);
    expect(result[0].username).toBe("ammar");
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(10);
    expect(result.totalCount).toBe(25);
    expect(result.totalPages).toBe(3);

    await getAdminUsersList({ page: -4, pageSize: 5000 });
    expect(mockUserFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 0, take: 200 })
    );
  });

  it("removes statefulTransactions, DEFAULT_GATEWAYS, and pricing from admin.defaults", () => {
    expect("statefulTransactions" in adminDefaults).toBe(false);
    expect("INITIAL_TRANSACTIONS" in adminDefaults).toBe(false);
    expect("DEFAULT_GATEWAYS" in adminDefaults).toBe(false);
    expect("pricing" in adminDefaults.DEFAULT_PLATFORM_SETTINGS).toBe(false);
    expect("gateways" in adminDefaults.DEFAULT_PLATFORM_SETTINGS).toBe(false);
  });

  it("renders allowOutgoingWebhooks and allowAiCopilot controls with aria-pressed in PlanQuotasSubTab", () => {
    const plans: AdminSubscriptionPlanItem[] = [
      {
        id: "plan-pro",
        slug: "pro",
        nameAr: "باقة المحترفين",
        nameEn: "Pro",
        isActive: true,
        sortOrder: 1,
        prices: [],
        quotas: {
          maxLinks: 50,
          allowCustomDomain: true,
          allowRemoveBranding: true,
          allowAdvancedThemes: true,
          allowDetailedAnalytics: true,
          allowPrioritySupport: true,
          customCssAllowed: true,
          storeCommissionRate: 3,
          allowAppointments: true,
          allowOutgoingWebhooks: true,
          allowAiCopilot: false,
        },
      },
    ];

    const html = renderToStaticMarkup(
      <PlanQuotasSubTab plans={plans} onSaveQuotas={vi.fn()} />
    );

    expect(html).toContain("خطافات الويب (Outgoing Webhooks)");
    expect(html).toContain("مساعد الذكاء الاصطناعي (AI Copilot)");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('data-quota-key="allowOutgoingWebhooks"');
    expect(html).toContain('data-quota-key="allowAiCopilot"');
  });

  it("handles partial or empty Prisma results safely in getPlatformAnalyticsData", async () => {
    mockUserCount.mockResolvedValue(0);
    mockLinkCount.mockResolvedValue(0);
    mockDailyLinkStatAggregate.mockResolvedValue({ _sum: { clicks: null } });
    mockDailyProfileStatAggregate.mockResolvedValue({ _sum: { views: null } });
    mockUserSubscriptionCount.mockResolvedValue(0);
    mockFinancialInvoiceAggregate.mockResolvedValue({ _sum: { amountTotal: null } });
    mockDailyLinkStatFindMany.mockResolvedValue([]);
    mockFinancialInvoiceGroupBy.mockResolvedValue([]);
    mockUserGroupBy.mockResolvedValue([]);
    mockUserFindMany.mockResolvedValue([]);
    mockFinancialInvoiceFindMany.mockResolvedValue([]);
    const data = await getPlatformAnalyticsData();
    expect(data).toMatchObject({ mrr: 0, mrrGrowthRate: null, proSubscribersCount: 0, totalUsers: 0 });
    expect(data.chartData).toHaveLength(14);
  });
});
