import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAdminPlans, upsertAdminPlan, deleteAdminPlan, updateAdminPlanQuotas } from "@/features/admin/server/admin-financials.service";
import { prisma } from "@/shared/db";
import { TEST_KEY, TEST_ADMIN_ID } from "./admin-financials-test.helpers";

vi.mock("@/shared/db", async () => {
  const { createMockFinancialsPrisma: factory } = await import("./admin-financials-test.helpers");
  return { prisma: factory() };
});

describe("Admin Financials — Plans & Quotas", () => {
  const originalEnv = process.env.PAYMENT_ENCRYPTION_KEY;
  beforeEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = TEST_KEY; vi.clearAllMocks(); });
  afterEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = originalEnv; });

  describe("getAdminPlans", () => {
    it("returns plans with prices, quotas, and subscriber counts", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValueOnce([
        {
          id: "plan_pro",
          slug: "pro",
          nameAr: "الاحترافية",
          nameEn: "Pro",
          descriptionAr: "للمحترفين وصناع المحتوى",
          badgeAr: "الأكثر شعبية",
          isActive: true,
          sortOrder: 2,
          createdAt: now,
          updatedAt: now,
          prices: [
            {
              id: "price_monthly_sar",
              planId: "plan_pro",
              currency: "SAR",
              billingCycle: "MONTHLY",
              amount: 49,
              originalAmount: 69,
              isActive: true,
              externalPriceId: null,
            },
          ],
          quotas: {
            id: "quota_pro",
            planId: "plan_pro",
            maxLinks: 50,
            allowCustomDomain: true,
            allowRemoveBranding: true,
            allowAdvancedThemes: true,
            allowDetailedAnalytics: true,
            allowPrioritySupport: true,
            customCssAllowed: true,
            storeCommissionRate: 2.0,
          },
          _count: {
            subscriptions: 28,
          },
        },
      ] as any);

      const plans = await getAdminPlans();

      expect(plans).toHaveLength(1);
      expect(plans[0].slug).toBe("pro");
      expect(plans[0].prices).toHaveLength(1);
      expect(plans[0].prices[0].amount).toBe(49);
      expect(plans[0].quotas.maxLinks).toBe(50);
      expect(plans[0].quotas.allowCustomDomain).toBe(true);
      expect(plans[0].subscribersCount).toBe(28);
    });

    it("applies default quotas when plan.quotas is null", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValueOnce([
        {
          id: "plan_free",
          slug: "free",
          nameAr: "المجانية",
          nameEn: "Free",
          descriptionAr: null,
          badgeAr: null,
          isActive: true,
          sortOrder: 1,
          createdAt: now,
          updatedAt: now,
          prices: [],
          quotas: null,
          _count: {
            subscriptions: 100,
          },
        },
      ] as any);

      const plans = await getAdminPlans();
      expect(plans[0].quotas.maxLinks).toBe(15);
      expect(plans[0].quotas.allowCustomDomain).toBe(false);
      expect(plans[0].quotas.storeCommissionRate).toBe(5.0);
    });
  });

  describe("upsertAdminPlan", () => {
    it("creates plan, quotas, and prices in a transaction and writes audit log", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findUnique)
        .mockResolvedValueOnce(null) // Slug check: not existing
        .mockResolvedValueOnce({
          id: "plan_new_123",
          slug: "agency",
          nameAr: "الوكالات",
          nameEn: "Agency",
          descriptionAr: "لفرق العمل الكبيرة",
          badgeAr: "متميز",
          isActive: true,
          sortOrder: 3,
          createdAt: now,
          updatedAt: now,
          prices: [
            {
              id: "price_1",
              planId: "plan_new_123",
              currency: "SAR",
              billingCycle: "MONTHLY",
              amount: 199,
              originalAmount: 249,
              isActive: true,
              externalPriceId: null,
            },
          ],
          quotas: {
            id: "quota_1",
            planId: "plan_new_123",
            maxLinks: 500,
            allowCustomDomain: true,
            allowRemoveBranding: true,
            allowAdvancedThemes: true,
            allowDetailedAnalytics: true,
            allowPrioritySupport: true,
            customCssAllowed: true,
            storeCommissionRate: 1.0,
          },
          _count: { subscriptions: 0 },
        } as any);

      vi.mocked(prisma.subscriptionPlan.create).mockResolvedValueOnce({
        id: "plan_new_123",
        slug: "agency",
        nameAr: "الوكالات",
        nameEn: "Agency",
        descriptionAr: "لفرق العمل الكبيرة",
        badgeAr: "متميز",
        isActive: true,
        sortOrder: 3,
        createdAt: now,
        updatedAt: now,
      } as any);

      const plan = await upsertAdminPlan(
        {
          slug: "Agency",
          nameAr: "الوكالات",
          nameEn: "Agency",
          descriptionAr: "لفرق العمل الكبيرة",
          badgeAr: "متميز",
          quotas: {
            maxLinks: 500,
            allowCustomDomain: true,
            storeCommissionRate: 1.0,
          },
          prices: [
            {
              currency: "SAR",
              billingCycle: "MONTHLY",
              amount: 199,
              originalAmount: 249,
              isActive: true,
            },
          ],
        },
        TEST_ADMIN_ID
      );

      expect(prisma.subscriptionPlan.create).toHaveBeenCalledTimes(1);
      expect(prisma.planQuota.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.planPrice.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          adminId: TEST_ADMIN_ID,
          action: "CREATE_PLAN",
          entity: "SubscriptionPlan",
          entityId: "plan_new_123",
        }),
      });
      expect(plan?.id).toBe("plan_new_123");
    });

    it("updates existing plan when id is provided", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.update).mockResolvedValueOnce({
        id: "plan_existing_123",
        slug: "pro-updated",
        nameAr: "الاحترافية المحدثة",
        nameEn: "Pro Updated",
        descriptionAr: "وصف محدث",
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
      } as any);

      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
        id: "plan_existing_123",
        slug: "pro-updated",
        nameAr: "الاحترافية المحدثة",
        nameEn: "Pro Updated",
        descriptionAr: "وصف محدث",
        badgeAr: null,
        isActive: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
        prices: [],
        quotas: null,
        _count: { subscriptions: 5 },
      } as any);

      const updated = await upsertAdminPlan(
        {
          id: "plan_existing_123",
          slug: "pro-updated",
          nameAr: "الاحترافية المحدثة",
          nameEn: "Pro Updated",
        },
        TEST_ADMIN_ID
      );

      expect(prisma.subscriptionPlan.update).toHaveBeenCalledTimes(1);
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "UPDATE_PLAN",
          entityId: "plan_existing_123",
        }),
      });
      expect(updated?.id).toBe("plan_existing_123");
    });
  });

  describe("deleteAdminPlan", () => {
    it("deactivates the plan if it has active subscribers", async () => {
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
        _count: { subscriptions: 15 },
      } as any);

      const res = await deleteAdminPlan("plan_pro", TEST_ADMIN_ID);

      expect(res.deleted).toBe(false);
      expect(res.deactivated).toBe(true);
      expect(prisma.subscriptionPlan.update).toHaveBeenCalledWith({
        where: { id: "plan_pro" },
        data: { isActive: false },
      });
      expect(prisma.subscriptionPlan.delete).not.toHaveBeenCalled();
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "DEACTIVATE_PLAN",
          entity: "SubscriptionPlan",
          entityId: "plan_pro",
        }),
      });
    });

    it("permanently deletes the plan if it has 0 subscribers", async () => {
      const now = new Date();
      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
        id: "plan_empty",
        slug: "empty",
        nameAr: "فارغة",
        nameEn: "Empty",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 9,
        createdAt: now,
        updatedAt: now,
        _count: { subscriptions: 0 },
      } as any);

      const res = await deleteAdminPlan("plan_empty", TEST_ADMIN_ID);

      expect(res.deleted).toBe(true);
      expect(res.deactivated).toBe(false);
      expect(prisma.subscriptionPlan.delete).toHaveBeenCalledWith({
        where: { id: "plan_empty" },
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "DELETE_PLAN",
          entity: "SubscriptionPlan",
          entityId: "plan_empty",
        }),
      });
    });

    it("throws an error if plan is not found", async () => {
      vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce(null);

      await expect(deleteAdminPlan("non_existent", TEST_ADMIN_ID)).rejects.toThrow(
        /الباقة غير موجودة/
      );
    });
  });

  describe("updateAdminPlanQuotas", () => {
    it("upserts plan quotas and logs audit action", async () => {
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
        id: "quota_123",
        planId: "plan_pro",
        maxLinks: 100,
        allowCustomDomain: true,
        allowRemoveBranding: true,
        allowAdvancedThemes: true,
        allowDetailedAnalytics: true,
        allowPrioritySupport: true,
        customCssAllowed: true,
        storeCommissionRate: 2.5,
        allowAppointments: false,
        allowOutgoingWebhooks: false,
        allowAiCopilot: false,
      } as any);

      const updated = await updateAdminPlanQuotas(
        "plan_pro",
        {
          maxLinks: 100,
          storeCommissionRate: 2.5,
        },
        TEST_ADMIN_ID
      );

      expect(updated.maxLinks).toBe(100);
      expect(prisma.planQuota.upsert).toHaveBeenCalledWith({
        where: { planId: "plan_pro" },
        create: expect.objectContaining({ maxLinks: 100, storeCommissionRate: 2.5 }),
        update: expect.objectContaining({ maxLinks: 100, storeCommissionRate: 2.5 }),
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "UPDATE_QUOTAS",
          entity: "PlanQuota",
          entityId: "plan_pro",
        }),
      });
    });
  });

});
