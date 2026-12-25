import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import * as overviewRoute from "@/app/api/admin/financials/overview/route";
import * as gatewaysRoute from "@/app/api/admin/financials/gateways/route";
import * as plansRoute from "@/app/api/admin/financials/plans/route";
import * as planIdRoute from "@/app/api/admin/financials/plans/[id]/route";
import * as quotasRoute from "@/app/api/admin/financials/quotas/route";
import * as currenciesRoute from "@/app/api/admin/financials/currencies/route";
import * as couponsRoute from "@/app/api/admin/financials/coupons/route";
import * as couponIdRoute from "@/app/api/admin/financials/coupons/[id]/route";
import * as transactionsRoute from "@/app/api/admin/financials/transactions/route";
import { prisma } from "@/shared/db";
import { TEST_KEY, TEST_ADMIN_ID } from "./admin-financials-test.helpers";

vi.mock("@/features/admin/server", async (orig) => {
  const actual = await orig<typeof import("@/features/admin/server")>();
  return { ...actual, requireAdminSession: vi.fn() };
});

vi.mock("@/shared/db", async () => {
  const { createMockFinancialsPrisma: factory } = await import("./admin-financials-test.helpers");
  return { prisma: factory() };
});

describe("Admin Financials — Route Handlers", () => {
  const originalEnv = process.env.PAYMENT_ENCRYPTION_KEY;
  beforeEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = TEST_KEY; vi.clearAllMocks(); });
  afterEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = originalEnv; });

  describe("Admin Financials Route Handlers", () => {
    beforeEach(() => {
      vi.mocked(requireAdminSession).mockResolvedValue({
        authorized: true,
        user: {
          id: TEST_ADMIN_ID,
          username: "sysadmin",
          role: "ADMIN",
          email: "admin@anlinks.io",
        },
      });
    });

    it("overview/route.ts blocks unauthorized users with 401", async () => {
      vi.mocked(requireAdminSession).mockResolvedValueOnce({
        authorized: false,
        response: NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 }),
      });

      const res = await overviewRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/overview"));
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("overview/route.ts returns 200 with stats for authorized admins", async () => {
      vi.mocked(prisma.paymentGateway.count).mockResolvedValue(5);
      vi.mocked(prisma.subscriptionPlan.count).mockResolvedValue(3);
      vi.mocked(prisma.currencyConfig.count).mockResolvedValue(4);
      vi.mocked(prisma.promotionCoupon.count).mockResolvedValue(2);
      vi.mocked(prisma.financialInvoice.count).mockResolvedValue(10);
      vi.mocked(prisma.financialInvoice.aggregate).mockResolvedValueOnce({
        _sum: { amountTotal: 1200 },
      } as any);

      const res = await overviewRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/overview"));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.totalRevenue).toBe(1200);
    });

    it("gateways/route.ts handles GET and PUT", async () => {
      const now = new Date();
      vi.mocked(prisma.paymentGateway.findMany).mockResolvedValueOnce([]);
      const getRes = await gatewaysRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/gateways"));
      expect(getRes.status).toBe(200);

      vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
        id: "gw_mada",
        code: "mada",
        nameAr: "مدى",
        nameEn: "Mada",
        category: "NATIONAL",
        isEnabled: false,
        isTestMode: true,
        publishableKey: null,
        secretKeyEncrypted: null,
        webhookSecret: null,
        feePercentage: 1.0,
        feeFixed: 1.0,
        feeFixedCurrency: "SAR",
        supportedCurrencies: ["SAR"],
        sortOrder: 1,
        createdAt: now,
        updatedAt: now,
      });
      vi.mocked(prisma.paymentGateway.update).mockResolvedValueOnce({
        id: "gw_mada",
        code: "mada",
        nameAr: "مدى",
        nameEn: "Mada",
        category: "NATIONAL",
        isEnabled: true,
        isTestMode: false,
        publishableKey: "pk_mada",
        secretKeyEncrypted: null,
        webhookSecret: null,
        feePercentage: 1.0,
        feeFixed: 1.0,
        feeFixedCurrency: "SAR",
        supportedCurrencies: ["SAR"],
        sortOrder: 1,
        createdAt: now,
        updatedAt: now,
      });

      const putReq = new NextRequest("http://localhost:3000/api/admin/financials/gateways", {
        method: "PUT",
        body: JSON.stringify({ id: "gw_mada", isEnabled: true }),
      });
      const putRes = await gatewaysRoute.PUT(putReq);
      expect(putRes.status).toBe(200);
      const putJson = await putRes.json();
      expect(putJson.success).toBe(true);
      expect(putJson.data.isEnabled).toBe(true);
    });

    it("plans/route.ts handles GET and POST", async () => {
      vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValueOnce([]);
      const getRes = await plansRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/plans"));
      expect(getRes.status).toBe(200);

      const postReq = new NextRequest("http://localhost:3000/api/admin/financials/plans", {
        method: "POST",
        body: JSON.stringify({
          slug: "creator",
          nameAr: "صانع المحتوى",
          nameEn: "Creator",
        }),
      });

      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findUnique)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: "plan_creator",
          slug: "creator",
          nameAr: "صانع المحتوى",
          nameEn: "Creator",
          descriptionAr: null,
          badgeAr: null,
          isActive: true,
          sortOrder: 1,
          createdAt: now,
          updatedAt: now,
          prices: [],
          quotas: null,
          _count: { subscriptions: 0 },
        } as any);
      vi.mocked(prisma.subscriptionPlan.create).mockResolvedValueOnce({
        id: "plan_creator",
        slug: "creator",
        nameAr: "صانع المحتوى",
        nameEn: "Creator",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 1,
        createdAt: now,
        updatedAt: now,
      } as any);

      const postRes = await plansRoute.POST(postReq);
      expect(postRes.status).toBe(201);
      const postJson = await postRes.json();
      expect(postJson.success).toBe(true);
      expect(postJson.data.slug).toBe("creator");
    });

    it("plans/[id]/route.ts handles PUT and DELETE", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.update).mockResolvedValueOnce({
        id: "plan_1",
        slug: "pro",
        nameAr: "برو",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
      } as any);
      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
        id: "plan_1",
        slug: "custom_temp",
        nameAr: "برو",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
        prices: [],
        quotas: null,
        _count: { subscriptions: 0 },
      } as any);

      const putReq = new NextRequest("http://localhost:3000/api/admin/financials/plans/plan_1", {
        method: "PUT",
        body: JSON.stringify({
          slug: "pro",
          nameAr: "برو",
          nameEn: "Pro",
        }),
      });
      const putRes = await planIdRoute.PUT(putReq, { params: Promise.resolve({ id: "plan_1" }) });
      expect(putRes.status).toBe(200);

      // DELETE
      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
        id: "plan_1",
        slug: "custom_temp",
        nameAr: "برو",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
        _count: { subscriptions: 0 },
      } as any);
      vi.mocked(prisma.subscriptionPlan.delete).mockResolvedValueOnce({
        id: "plan_1",
        slug: "pro",
        nameAr: "برو",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
      } as any);

      const delReq = new NextRequest("http://localhost:3000/api/admin/financials/plans/plan_1", {
        method: "DELETE",
      });
      // Non-protected custom tier slug in delete test
      vi.mocked(prisma.subscriptionPlan.findUnique).mockReset().mockResolvedValueOnce({
        id: "plan_1",
        slug: "custom_tier",
        nameAr: "مخصصة",
        nameEn: "Custom",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
        _count: { subscriptions: 0 },
      } as any);
      vi.mocked(prisma.subscriptionPlan.delete).mockResolvedValueOnce({
        id: "plan_1",
        slug: "custom_tier",
        nameAr: "مخصصة",
        nameEn: "Custom",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
      } as any);
      const delRes = await planIdRoute.DELETE(delReq, { params: Promise.resolve({ id: "plan_1" }) });
      expect(delRes.status).toBe(200);
      const delJson = await delRes.json();
      expect(delJson.success).toBe(true);
      expect(delJson.deleted).toBe(true);
    });

    it("quotas/route.ts updates quotas", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
        id: "plan_pro",
        slug: "pro",
        nameAr: "برو",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
      } as any);
      vi.mocked(prisma.planQuota.upsert).mockResolvedValueOnce({
        id: "quota_pro",
        planId: "plan_pro",
        maxLinks: 200,
        allowCustomDomain: true,
        allowRemoveBranding: true,
        allowAdvancedThemes: true,
        allowDetailedAnalytics: true,
        allowPrioritySupport: true,
        customCssAllowed: true,
        storeCommissionRate: 3.0,
        allowAppointments: false,
        allowOutgoingWebhooks: false,
        allowAiCopilot: false,
      } as any);

      const req = new NextRequest("http://localhost:3000/api/admin/financials/quotas", {
        method: "PUT",
        body: JSON.stringify({
          planId: "plan_pro",
          maxLinks: 200,
        }),
      });

      const res = await quotasRoute.PUT(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.maxLinks).toBe(200);
    });

    it("currencies/route.ts handles GET and PUT", async () => {
      const now = new Date();
      vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([]);
      const getRes = await currenciesRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/currencies"));
      expect(getRes.status).toBe(200);

      vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValueOnce({
        code: "KWD",
        nameAr: "دينار كويتي",
        nameEn: "Kuwaiti Dinar",
        symbol: "د.ك",
        symbolEn: "KWD",
        decimals: 3,
        exchangeRateToUSD: 3.25,
        isBaseCurrency: false,
        isActive: true,
        isRateLocked: false,
        fxRateSource: "SEED",
        fxRateUpdatedAt: now,
        autoDetectCountries: ["KW"],
        updatedAt: now,
      });
      vi.mocked(prisma.currencyConfig.update).mockResolvedValueOnce({
        code: "KWD",
        nameAr: "دينار كويتي",
        nameEn: "Kuwaiti Dinar",
        symbol: "د.ك",
        symbolEn: "KWD",
        decimals: 3,
        exchangeRateToUSD: 3.27,
        isBaseCurrency: false,
        isActive: true,
        isRateLocked: false,
        fxRateSource: "MANUAL",
        fxRateUpdatedAt: now,
        autoDetectCountries: ["KW"],
        updatedAt: now,
      });

      const putReq = new NextRequest("http://localhost:3000/api/admin/financials/currencies", {
        method: "PUT",
        body: JSON.stringify({
          code: "KWD",
          exchangeRateToUSD: 3.27,
        }),
      });
      const putRes = await currenciesRoute.PUT(putReq);
      expect(putRes.status).toBe(200);
      const putJson = await putRes.json();
      expect(putJson.success).toBe(true);
      expect(putJson.data.exchangeRateToUSD).toBe(3.27);
    });

    it("coupons/route.ts and coupons/[id]/route.ts handle full coupon lifecycle", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.findMany).mockResolvedValueOnce([]);
      const getRes = await couponsRoute.GET(new NextRequest("http://localhost:3000/api/admin/financials/coupons"));
      expect(getRes.status).toBe(200);

      // POST create
      vi.mocked(prisma.promotionCoupon.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.promotionCoupon.create).mockResolvedValueOnce({
        id: "cp_vip",
        code: "VIP100",
        descriptionAr: "خصم حصري",
        discountType: "PERCENTAGE",
        discountValue: 100,
        currency: null,
        maxUses: 10,
        usedCount: 0,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: true,
        applicablePlanSlugs: ["agency"],
        createdAt: now,
      });

      const postReq = new NextRequest("http://localhost:3000/api/admin/financials/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: "VIP100",
          discountType: "PERCENTAGE",
          discountValue: 100,
        }),
      });
      const postRes = await couponsRoute.POST(postReq);
      expect(postRes.status).toBe(201);

      // PATCH toggle
      vi.mocked(prisma.promotionCoupon.update).mockResolvedValueOnce({
        id: "cp_vip",
        code: "VIP100",
        descriptionAr: "خصم حصري",
        discountType: "PERCENTAGE",
        discountValue: 100,
        currency: null,
        maxUses: 10,
        usedCount: 0,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: false,
        applicablePlanSlugs: ["agency"],
        createdAt: now,
      });
      const patchReq = new NextRequest("http://localhost:3000/api/admin/financials/coupons/cp_vip", {
        method: "PATCH",
        body: JSON.stringify({ isActive: false }),
      });
      const patchRes = await couponIdRoute.PATCH(patchReq, { params: Promise.resolve({ id: "cp_vip" }) });
      expect(patchRes.status).toBe(200);
      const patchJson = await patchRes.json();
      expect(patchJson.data.isActive).toBe(false);

      // DELETE
      vi.mocked(prisma.promotionCoupon.delete).mockResolvedValueOnce({
        id: "cp_vip",
        code: "VIP100",
        descriptionAr: null,
        discountType: "PERCENTAGE",
        discountValue: 100,
        currency: null,
        maxUses: null,
        usedCount: 0,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: false,
        applicablePlanSlugs: [],
        createdAt: now,
      });
      const delReq = new NextRequest("http://localhost:3000/api/admin/financials/coupons/cp_vip", {
        method: "DELETE",
      });
      const delRes = await couponIdRoute.DELETE(delReq, { params: Promise.resolve({ id: "cp_vip" }) });
      expect(delRes.status).toBe(200);
    });

    it("transactions/route.ts returns transactions list", async () => {
      vi.mocked(prisma.financialInvoice.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.financialInvoice.count).mockResolvedValueOnce(0);

      const req = new NextRequest("http://localhost:3000/api/admin/financials/transactions?page=1&limit=20&status=PAID");
      const res = await transactionsRoute.GET(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.items).toEqual([]);
    });
  });
});
