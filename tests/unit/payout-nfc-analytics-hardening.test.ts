import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockGuard, mockAuth, mockGetOrCreateCard, mockCreateLivePsp } = vi.hoisted(() => ({
  mockPrisma: {
    payoutRequest: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    financialAuditLog: { create: vi.fn() },
    financialInvoice: {
      upsert: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
    },
    nfcCardOrder: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    nfcCard: { findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn() },
    linkClick: { groupBy: vi.fn(), findMany: vi.fn() },
    digitalOrder: { groupBy: vi.fn(), findMany: vi.fn() },
    dailyProfileStat: { aggregate: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
    dailyLinkStat: { aggregate: vi.fn(), findMany: vi.fn() },
    user: { count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
    link: { count: vi.fn() },
    userSubscription: { count: vi.fn() },
    currencyConfig: { findMany: vi.fn() },
    platformSetting: { findUnique: vi.fn() },
    securityAuditLog: { findMany: vi.fn() },
    report: { groupBy: vi.fn() },
    $transaction: vi.fn(),
  },
  mockGuard: vi.fn(),
  mockAuth: vi.fn(),
  mockGetOrCreateCard: vi.fn(),
  mockCreateLivePsp: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: mockGuard,
}));
vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn().mockReturnValue(null),
}));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockAuth,
}));
vi.mock("@/features/nfc-card/server/nfc-card.service", () => ({
  getOrCreateUserNfcCard: mockGetOrCreateCard,
}));
vi.mock("@/features/payments/server/psp-adapters.service", () => ({
  createLivePspCheckoutSession: mockCreateLivePsp,
}));

import { processAutomatedPayout } from "@/features/settings/server/payout-gateway.service";
import { PATCH as adminPayoutPatch } from "@/app/api/admin/payouts/route";
import { formatNfcOrderDTO } from "@/features/nfc-card/server/nfc-fulfillment.helper";
import { updateNfcOrderStatusByAdmin } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { POST as nfcOrdersPost } from "@/app/api/nfc-card/orders/route";
import {
  captureNfcCardOrder,
  recordNfcFinancialInvoice,
} from "@/features/payments/server/nfc-capture.helper";
import { aggregateAnalyticsBreakdowns } from "@/features/analytics/server/analytics-breakdown.service";
import { getCreatorRevenueFunnel } from "@/features/analytics/server/revenue-analytics.service";
import { getPlatformAnalyticsData } from "@/features/admin/server/admin-analytics.service";
import { getAdminUsersList } from "@/features/admin/server/admin-users.service";

describe("Task 5: Payout/NFC Stub Closure & Creator/Admin Analytics Hardening", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    mockGuard.mockResolvedValue({ authorized: true, user: { id: "admin-1" } });
    mockAuth.mockResolvedValue({
      isAuthenticated: true,
      user: { id: "user-1", email: "user@anlinks.dev" },
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("1. Automated Payout Production Gate", () => {
    it("rejects processAutomatedPayout in production for ALL rails (including MANUAL/undefined) unless ENABLE_SANDBOX_SARIE_WIRE=true", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ENABLE_SANDBOX_SARIE_WIRE;

      const manualRes = await processAutomatedPayout(
        { id: "p1", userId: "u1", amount: 300, currency: "SAR", payoutRail: "MANUAL" },
        { iban: "SA0380000000608010167519", beneficiaryName: "Creator" }
      );
      expect(manualRes.success).toBe(false);
      expect(manualRes.status).toBe("FAILED");
      expect(manualRes.externalPayoutRef).toBeUndefined();

      const sarieRes = await processAutomatedPayout(
        { id: "p2", userId: "u1", amount: 300, currency: "SAR", payoutRail: "SARIE_INSTANT" },
        { iban: "SA0380000000608010167519", beneficiaryName: "Creator" }
      );
      expect(sarieRes.success).toBe(false);
      expect(sarieRes.status).toBe("FAILED");

      process.env.ENABLE_SANDBOX_SARIE_WIRE = "true";
      const enabledRes = await processAutomatedPayout(
        { id: "p3", userId: "u1", amount: 300, currency: "SAR", payoutRail: "SARIE_INSTANT" },
        { iban: "SA0380000000608010167519", beneficiaryName: "Creator" }
      );
      expect(enabledRes.success).toBe(true);
      expect(enabledRes.status).toBe("TRANSFERRED");
    });

    it("rejects PATCH /api/admin/payouts AUTO_PAYOUT in production without marking payout transferred/approved", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ENABLE_SANDBOX_SARIE_WIRE;

      mockPrisma.payoutRequest.findUnique.mockResolvedValue({
        id: "p-manual-1",
        userId: "u1",
        amount: 200,
        currency: "SAR",
        status: "PENDING",
        payoutRail: "MANUAL",
        user: { payoutProfile: { iban: "SA0380000000608010167519", beneficiaryName: "A", bankName: "SNB" } },
      });

      const req = new NextRequest("http://localhost:3000/api/admin/payouts", {
        method: "PATCH",
        body: JSON.stringify({ payoutId: "p-manual-1", action: "AUTO_PAYOUT" }),
      });

      const res = await adminPayoutPatch(req);
      expect(res.status).toBe(400);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe("2. NFC Tracking Integrity, 30-Min Pending Window & Platform Tax Config", () => {
    it("never fabricates carrier external tracking URLs when no real trackingUrl is supplied", async () => {
      const bareDto = formatNfcOrderDTO({
        id: "ord-1",
        cardId: "card-1",
        recipientName: "خالد",
        phoneNumber: "0500000000",
        country: "SA",
        city: "الرياض",
        carrier: "ARAMEX",
        trackingNumber: "ARAMEX-12345678",
        status: "IN_TRANSIT",
        amountTotal: 131,
        shippingCost: 32,
        currency: "SAR",
        createdAt: new Date(),
      });
      expect(bareDto.trackingUrl).toBeNull();

      const emptyDto = formatNfcOrderDTO({
        id: "ord-2",
        cardId: "card-1",
        recipientName: "خالد",
        phoneNumber: "0500000000",
        country: "SA",
        city: "الرياض",
        carrier: "SMSA",
        trackingNumber: "   ",
        status: "IN_TRANSIT",
        amountTotal: 127,
        shippingCost: 28,
        currency: "SAR",
        createdAt: new Date(),
      });
      expect(emptyDto.trackingUrl).toBeNull();
      expect(emptyDto.trackingNumber).toBeNull();

      const suppliedUrlDto = formatNfcOrderDTO({
        id: "ord-3",
        cardId: "card-1",
        recipientName: "خالد",
        phoneNumber: "0500000000",
        country: "SA",
        city: "الرياض",
        carrier: "SMSA",
        trackingNumber: "REAL-999",
        trackingUrl: "https://carrier.example/track/REAL-999",
        status: "IN_TRANSIT",
        amountTotal: 127,
        shippingCost: 28,
        currency: "SAR",
        createdAt: new Date(),
      });
      expect(suppliedUrlDto.trackingUrl).toBe("https://carrier.example/track/REAL-999");

      mockPrisma.nfcCardOrder.findUnique.mockResolvedValue({
        id: "ord-4",
        status: "PRINTED",
        carrier: "ARAMEX",
        trackingNumber: null,
        shippedAt: null,
        deliveredAt: null,
      });
      mockPrisma.nfcCardOrder.update.mockImplementation(async ({ data }) => ({
        id: "ord-4",
        cardId: "c1",
        recipientName: "أحمد",
        phoneNumber: "0501",
        country: "SA",
        city: "جدة",
        carrier: "ARAMEX",
        trackingNumber: data.trackingNumber ?? null,
        status: data.status,
        amountTotal: 131,
        shippingCost: 32,
        currency: "SAR",
        createdAt: new Date(),
      }));

      const inTransit = await updateNfcOrderStatusByAdmin("ord-4", { status: "IN_TRANSIT" });
      expect(inTransit.trackingNumber).toBeNull();
      expect(inTransit.trackingUrl).toBeNull();
    });

    it("cancels stale PENDING_PAYMENT NFC orders older than 30 minutes (not 2 minutes)", async () => {
      mockGetOrCreateCard.mockResolvedValue({
        id: "card-1",
        cardCode: "an-u1",
        nfcTapUrl: "https://anlinks.dev/nfc/an-u1",
        qrScanUrl: "https://anlinks.dev/nfc/an-u1?src=qr",
        username: "u1",
        avatarUrl: null,
        cardTitle: "U1",
        cardSubtitle: "",
        material: "matte_black",
        orientation: "horizontal",
        accentColor: "#4edea3",
        customBgColor: "#111",
        customTextColor: "#fff",
        cardShape: "rounded",
        cardPattern: "glow",
        showAvatar: true,
        showNfcIcon: true,
        showQrOnBack: true,
        showBarcodeOnBack: true,
        qrForeground: "#000",
        qrBackground: "#fff",
        barcodeValue: "AN-U1",
      });
      mockPrisma.platformSetting.findUnique.mockResolvedValue(null);
      mockPrisma.paymentGateway.findFirst.mockResolvedValue({
        code: "mada",
        isEnabled: true,
        isTestMode: false,
        publishableKey: "pk",
        secretKeyEncrypted: "sk",
      });
      mockPrisma.nfcCardOrder.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.nfcCardOrder.create.mockResolvedValue({ id: "nfc-ord-1" });
      mockCreateLivePsp.mockResolvedValue({ ok: true, checkoutUrl: "https://pay.example/session" });

      const beforeMs = Date.now();
      const req = new NextRequest("http://localhost:3000/api/nfc-card/orders", {
        method: "POST",
        body: JSON.stringify({
          recipientName: "سعد",
          phoneNumber: "0555555555",
          city: "الرياض",
          streetAddress: "العليا",
          carrier: "SMSA",
        }),
      });

      const res = await nfcOrdersPost(req);
      expect(res.status).toBe(201);
      const updateCall = mockPrisma.nfcCardOrder.updateMany.mock.calls[0][0];
      const cutoffDate: Date = updateCall.where.createdAt.lt;
      const elapsedMs = beforeMs - cutoffDate.getTime();
      expect(elapsedMs).toBeGreaterThanOrEqual(29 * 60 * 1000);
      expect(elapsedMs).toBeLessThanOrEqual(31 * 60 * 1000);
    });

    it("applies resolvePlatformTaxConfig() in recordNfcFinancialInvoice requiring vatNumber before extracting Saudi VAT", async () => {
      delete process.env.ZATCA_VAT_NUMBER;
      process.env.ZATCA_VAT_RATE = "0.15";
      mockPrisma.financialInvoice.upsert.mockResolvedValue({});

      await recordNfcFinancialInvoice(
        { id: "nfc-12345678", userId: "u1", amountTotal: 127, currency: "SAR", paymentTxId: "pay_1" },
        "pay_1"
      );

      expect(mockPrisma.financialInvoice.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            vatRate: 0,
            taxAmount: 0,
            amountSubtotal: 127,
            amountTotal: 127,
          }),
        })
      );

      process.env.ZATCA_VAT_NUMBER = "300000000000003";
      process.env.ZATCA_VAT_RATE = "0.15";
      await captureNfcCardOrder; // ensure export exists
      await recordNfcFinancialInvoice(
        { id: "nfc-87654321", userId: "u1", amountTotal: 115, currency: "SAR", paymentTxId: "pay_2" },
        "pay_2"
      );

      expect(mockPrisma.financialInvoice.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            vatRate: 0.15,
            taxAmount: 15,
            amountSubtotal: 100,
            amountTotal: 115,
          }),
        })
      );
    });
  });

  describe("3. Admin Analytics: Sandbox Exclusion, Calendar-Day Bucketing & MRR Normalization", () => {
    it("excludes DigitalOrder.isSandbox=true, buckets chartData by YYYY-MM-DD, and normalizes YEARLY/12 & excludes LIFETIME MRR", async () => {
      const now = new Date();
      const todayIso = now.toISOString().slice(0, 10);
      const morning = new Date(`${todayIso}T08:15:10.123Z`);
      const evening = new Date(`${todayIso}T21:45:55.987Z`);

      mockPrisma.user.count.mockResolvedValue(10);
      mockPrisma.link.count.mockResolvedValue(20);
      mockPrisma.dailyLinkStat.aggregate.mockResolvedValue({ _sum: { clicks: 100 } });
      mockPrisma.dailyProfileStat.aggregate.mockResolvedValue({ _sum: { views: 200 } });
      mockPrisma.userSubscription.count.mockResolvedValue(3);
      mockPrisma.currencyConfig.findMany.mockResolvedValue([
        { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true },
        { code: "USD", exchangeRateToUSD: 1.0 },
      ]);
      mockPrisma.dailyLinkStat.findMany.mockResolvedValue([]);
      mockPrisma.dailyProfileStat.groupBy.mockResolvedValue([]);
      mockPrisma.digitalOrder.groupBy.mockResolvedValue([]);
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.financialInvoice.findMany.mockResolvedValue([]);

      mockPrisma.financialInvoice.groupBy
        .mockResolvedValueOnce([
          { currency: "SAR", billingCycle: "MONTHLY", _sum: { amountTotal: 100 } },
          { currency: "SAR", billingCycle: "YEARLY", _sum: { amountTotal: 1200 } },
          { currency: "SAR", billingCycle: "LIFETIME", _sum: { amountTotal: 5000 } },
        ])
        .mockResolvedValueOnce([
          { currency: "SAR", billingCycle: "YEARLY", _sum: { amountTotal: 1200 } },
          { currency: "SAR", billingCycle: "LIFETIME", _sum: { amountTotal: 9000 } },
        ])
        .mockResolvedValueOnce([
          { createdAt: morning, currency: "SAR", _sum: { amountTotal: 60 } },
          { createdAt: evening, currency: "SAR", _sum: { amountTotal: 40 } },
        ]);

      mockPrisma.user.groupBy.mockResolvedValue([
        { createdAt: morning, _count: { _all: 2 } },
        { createdAt: evening, _count: { _all: 3 } },
      ]);

      const data = await getPlatformAnalyticsData();

      expect(data.mrr).toBe(200);
      expect(data.mrrGrowthRate).toBe(100);
      expect(data.chartData[data.chartData.length - 1].revenue).toBe(100);
      expect(data.chartData[data.chartData.length - 1].users).toBe(5);
      expect(mockPrisma.digitalOrder.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isSandbox: false }),
        })
      );
    });

    it("executes pure UTC TO_CHAR SQL bucketing when prisma.$queryRaw is available", async () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      mockPrisma.user.count.mockResolvedValue(12);
      mockPrisma.link.count.mockResolvedValue(24);
      mockPrisma.dailyLinkStat.aggregate.mockResolvedValue({ _sum: { clicks: 50 } });
      mockPrisma.dailyProfileStat.aggregate.mockResolvedValue({ _sum: { views: 100 } });
      mockPrisma.userSubscription.count.mockResolvedValue(2);
      mockPrisma.currencyConfig.findMany.mockResolvedValue([
        { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true },
        { code: "USD", exchangeRateToUSD: 1.0 },
      ]);
      mockPrisma.dailyLinkStat.findMany.mockResolvedValue([]);
      mockPrisma.dailyProfileStat.groupBy.mockResolvedValue([]);
      mockPrisma.digitalOrder.groupBy.mockResolvedValue([]);
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.financialInvoice.findMany.mockResolvedValue([]);
      mockPrisma.financialInvoice.groupBy.mockResolvedValue([]);

      const queryRawMock = vi
        .fn()
        .mockResolvedValueOnce([
          { day: todayIso, currency: "SAR", total: 80 },
          { day: todayIso, currency: "USD", total: 10 },
        ])
        .mockResolvedValueOnce([{ day: todayIso, count: 6 }]);
      (mockPrisma as Record<string, unknown>).$queryRaw = queryRawMock;

      try {
        const data = await getPlatformAnalyticsData();

        expect(queryRawMock).toHaveBeenCalledTimes(2);
        const sql1 = (queryRawMock.mock.calls[0][0] as TemplateStringsArray).join(" ");
        const sql2 = (queryRawMock.mock.calls[1][0] as TemplateStringsArray).join(" ");
        expect(sql1).toContain(`TO_CHAR("createdAt", 'YYYY-MM-DD')`);
        expect(sql1).not.toContain("AT TIME ZONE");
        expect(sql2).toContain(`TO_CHAR("createdAt", 'YYYY-MM-DD')`);
        expect(sql2).not.toContain("AT TIME ZONE");

        const lastBucket = data.chartData[data.chartData.length - 1];
        expect(lastBucket.revenue).toBe(117.5);
        expect(lastBucket.users).toBe(6);
      } finally {
        delete (mockPrisma as Record<string, unknown>).$queryRaw;
      }
    });
  });

  describe("4. Full-Dataset Breakdowns, Revenue Funnel & Pro User Filtering", () => {
    it("aggregateAnalyticsBreakdowns uses full groupBy denominators without take:500 or top-6 country distortion", async () => {
      const countryRows = [
        { country: "SA", _count: { _all: 50 } },
        { country: "AE", _count: { _all: 20 } },
        { country: "KW", _count: { _all: 10 } },
        { country: "QA", _count: { _all: 5 } },
        { country: "BH", _count: { _all: 5 } },
        { country: "OM", _count: { _all: 2 } },
        { country: "EG", _count: { _all: 4 } },
        { country: "JO", _count: { _all: 4 } },
      ];
      const deviceRows = [
        { device: "mobile", _count: { _all: 450 } },
        { device: "desktop", _count: { _all: 150 } },
      ];
      const refererRows = [
        { referer: "https://instagram.com/p/1", _count: { _all: 360 } },
        { referer: "", _count: { _all: 240 } },
      ];
      const utmRows = [{ utmSource: "ramadan", _count: { _all: 100 } }];

      mockPrisma.linkClick.groupBy.mockImplementation(async (args: { by: string[] }) => {
        if (args.by.includes("country")) return countryRows;
        if (args.by.includes("device")) return deviceRows;
        if (args.by.includes("referer")) return refererRows;
        if (args.by.includes("utmSource")) return utmRows;
        return [];
      });

      const result = await aggregateAnalyticsBreakdowns(["lnk-1"], new Date("2026-11-01T00:00:00Z"), {
        includeFallback: false,
      });

      expect(mockPrisma.linkClick.findMany).not.toHaveBeenCalled();
      expect(result.countries[0].percentage).toBe("50%");
      expect(result.devices.find((d) => d.count === 450)?.percentage).toBe(75);
      expect(result.trafficSources.find((s) => s.name.includes("Instagram"))?.percentage).toBe(60);
      expect(result.trafficSources.find((s) => s.name.includes("Direct"))?.percentage).toBe(40);
      expect(result.utmClicks[0]).toMatchObject({ source: "ramadan", clicks: 100, percentage: 100 });
    });

    it("getCreatorRevenueFunnel excludes sandbox/failed orders using groupBy or filtered aggregates", async () => {
      mockPrisma.digitalOrder.groupBy.mockResolvedValueOnce([
        { currency: "SAR", utmSource: "instagram", _sum: { amount: 250, creatorNetAmount: 237.5 }, _count: { _all: 2 } },
      ]);
      mockPrisma.dailyProfileStat.aggregate.mockResolvedValueOnce({ _sum: { views: 100 } });

      const funnel = await getCreatorRevenueFunnel({
        creatorId: "c1",
        username: "creator1",
        sinceDate: new Date("2026-11-15T00:00:00Z"),
        prevSinceDate: new Date("2026-11-01T00:00:00Z"),
        currentViews: 200,
      });

      expect(mockPrisma.digitalOrder.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            creatorId: "c1",
            isSandbox: false,
            status: { in: ["PAID", "DELIVERED", "COMPLETED"] },
          }),
        })
      );
      expect(funnel.grossRevenue).toBe(250);
      expect(funnel.netRevenue).toBe(237.5);
      expect(funnel.paidOrdersCount).toBe(2);
    });

    it("getAdminUsersList filters status='pro' on active non-free subscriptions and bounds audit log fetching", async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          id: "u-pro",
          email: "pro@anlinks.dev",
          username: "pro_user",
          role: "USER",
          isSuspended: false,
          createdAt: new Date("2026-11-01T00:00:00Z"),
          profile: { displayName: "Pro", location: "SA" },
          _count: { links: 5 },
        },
      ]);
      mockPrisma.user.count.mockResolvedValue(1);
      mockPrisma.report.groupBy.mockResolvedValue([]);
      mockPrisma.securityAuditLog.findMany.mockResolvedValue([]);

      const users = await getAdminUsersList({ status: "pro", page: 1, pageSize: 20 });

      expect(users).toHaveLength(1);
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({
                subscriptions: {
                  some: expect.objectContaining({
                    status: { in: ["ACTIVE", "TRIAL"] },
                    plan: { slug: { not: "free" } },
                  }),
                },
              }),
              expect.objectContaining({
                adminGrants: {
                  some: expect.objectContaining({
                    status: "ACTIVE",
                    plan: { slug: { not: "free" } },
                  }),
                },
              }),
            ]),
          }),
        })
      );
      expect(mockPrisma.securityAuditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            eventType: "ACCOUNT_DELETION_REQUESTED",
            userId: { in: ["u-pro"] },
          }),
          take: expect.any(Number),
        })
      );
    });
  });
});
