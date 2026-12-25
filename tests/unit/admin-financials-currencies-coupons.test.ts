import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAdminCurrencies, updateAdminCurrency, getAdminCoupons, createAdminCoupon, toggleAdminCoupon, deleteAdminCoupon } from "@/features/admin/server/admin-financials.service";
import { prisma } from "@/shared/db";
import { TEST_KEY, TEST_ADMIN_ID } from "./admin-financials-test.helpers";

vi.mock("@/shared/db", async () => {
  const { createMockFinancialsPrisma: factory } = await import("./admin-financials-test.helpers");
  return { prisma: factory() };
});

describe("Admin Financials — Currencies & Coupons", () => {
  const originalEnv = process.env.PAYMENT_ENCRYPTION_KEY;
  beforeEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = TEST_KEY; vi.clearAllMocks(); });
  afterEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = originalEnv; });

  describe("Currencies Management", () => {
    it("retrieves currencies ordered by base currency first", async () => {
      const now = new Date();
      vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([
        {
          code: "SAR",
          nameAr: "ريال سعودي",
          nameEn: "Saudi Riyal",
          symbol: "ر.س",
          symbolEn: "SAR",
          decimals: 2,
          exchangeRateToUSD: 3.75,
          isBaseCurrency: true,
          isActive: true,
          isRateLocked: false,
          fxRateSource: "SEED",
          fxRateUpdatedAt: now,
          autoDetectCountries: ["SA"],
          updatedAt: now,
        },
        {
          code: "AED",
          nameAr: "درهم إماراتي",
          nameEn: "UAE Dirham",
          symbol: "د.إ",
          symbolEn: "AED",
          decimals: 2,
          exchangeRateToUSD: 3.67,
          isBaseCurrency: false,
          isActive: true,
          isRateLocked: false,
          fxRateSource: "SEED",
          fxRateUpdatedAt: now,
          autoDetectCountries: ["AE"],
          updatedAt: now,
        },
      ]);

      const currencies = await getAdminCurrencies();
      expect(currencies).toHaveLength(2);
      expect(currencies[0].code).toBe("SAR");
      expect(currencies[0].isBaseCurrency).toBe(true);
      expect(currencies[1].code).toBe("AED");
    });

    it("updates currency exchange rate and logs audit action", async () => {
      const now = new Date();
      vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValueOnce({
        code: "EGP",
        nameAr: "جنيه مصري",
        nameEn: "Egyptian Pound",
        symbol: "ج.م",
        symbolEn: "EGP",
        decimals: 2,
        exchangeRateToUSD: 48.5,
        isBaseCurrency: false,
        isActive: true,
        isRateLocked: false,
        fxRateSource: "SEED",
        fxRateUpdatedAt: now,
        autoDetectCountries: ["EG"],
        updatedAt: now,
      });

      vi.mocked(prisma.currencyConfig.update).mockResolvedValueOnce({
        code: "EGP",
        nameAr: "جنيه مصري",
        nameEn: "Egyptian Pound",
        symbol: "ج.م",
        symbolEn: "EGP",
        decimals: 2,
        exchangeRateToUSD: 50.0,
        isBaseCurrency: false,
        isActive: true,
        isRateLocked: false,
        fxRateSource: "MANUAL",
        fxRateUpdatedAt: now,
        autoDetectCountries: ["EG", "SD"],
        updatedAt: now,
      });

      const updated = await updateAdminCurrency(
        "EGP",
        {
          code: "EGP",
          exchangeRateToUSD: 50.0,
          autoDetectCountries: ["EG", "SD"],
        },
        TEST_ADMIN_ID
      );

      expect(updated.exchangeRateToUSD).toBe(50.0);
      expect(updated.autoDetectCountries).toEqual(["EG", "SD"]);
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "UPDATE_CURRENCY",
          entity: "CurrencyConfig",
          entityId: "EGP",
        }),
      });
    });
  });

  describe("Coupons Management", () => {
    it("retrieves coupon list", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.findMany).mockResolvedValueOnce([
        {
          id: "coupon_1",
          code: "FOUNDER50",
          descriptionAr: "خصم المؤسسين",
          discountType: "PERCENTAGE",
          discountValue: 50,
          currency: null,
          maxUses: 100,
          usedCount: 23,
          maxUsesPerUser: 1,
          validFrom: now,
          validUntil: null,
          isActive: true,
          applicablePlanSlugs: ["pro", "agency"],
          createdAt: now,
        },
      ]);

      const coupons = await getAdminCoupons();
      expect(coupons).toHaveLength(1);
      expect(coupons[0].code).toBe("FOUNDER50");
      expect(coupons[0].discountValue).toBe(50);
    });

    it("creates coupon with uppercase code and uniqueness verification", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.promotionCoupon.create).mockResolvedValueOnce({
        id: "coupon_new",
        code: "SUMMER2026",
        descriptionAr: "عرض الصيف",
        discountType: "FIXED_AMOUNT",
        discountValue: 25,
        currency: "SAR",
        maxUses: 50,
        usedCount: 0,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: true,
        applicablePlanSlugs: ["pro"],
        createdAt: now,
      });

      const coupon = await createAdminCoupon(
        {
          code: "summer2026 ", // should be trimmed & uppercase
          descriptionAr: "عرض الصيف",
          discountType: "FIXED_AMOUNT",
          discountValue: 25,
          maxUses: 50,
          applicablePlanSlugs: ["pro"],
        },
        TEST_ADMIN_ID
      );

      expect(coupon.code).toBe("SUMMER2026");
      expect(prisma.promotionCoupon.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          code: "SUMMER2026",
          discountType: "FIXED_AMOUNT",
          discountValue: 25,
        }),
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "CREATE_COUPON",
          entity: "PromotionCoupon",
          entityId: "coupon_new",
        }),
      });
    });

    it("throws error when creating duplicate coupon code", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.findUnique).mockResolvedValueOnce({
        id: "existing_cp",
        code: "DUPLICATE",
        descriptionAr: null,
        discountType: "PERCENTAGE",
        discountValue: 10,
        currency: null,
        maxUses: null,
        usedCount: 0,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: true,
        applicablePlanSlugs: [],
        createdAt: now,
      });

      await expect(
        createAdminCoupon(
          {
            code: "DUPLICATE",
            discountType: "PERCENTAGE",
            discountValue: 10,
          },
          TEST_ADMIN_ID
        )
      ).rejects.toThrow(/رمز الكوبون مستخدم مسبقاً/);
    });

    it("toggles coupon active status", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.update).mockResolvedValueOnce({
        id: "coupon_1",
        code: "OFF50",
        descriptionAr: null,
        discountType: "PERCENTAGE",
        discountValue: 50,
        currency: null,
        maxUses: null,
        usedCount: 5,
        maxUsesPerUser: 1,
        validFrom: now,
        validUntil: null,
        isActive: false,
        applicablePlanSlugs: [],
        createdAt: now,
      });

      const toggled = await toggleAdminCoupon("coupon_1", false, TEST_ADMIN_ID);
      expect(toggled.isActive).toBe(false);
      expect(prisma.promotionCoupon.update).toHaveBeenCalledWith({
        where: { id: "coupon_1" },
        data: { isActive: false },
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "TOGGLE_COUPON",
          entityId: "coupon_1",
        }),
      });
    });

    it("deletes coupon and logs audit action", async () => {
      const now = new Date();
      vi.mocked(prisma.promotionCoupon.delete).mockResolvedValueOnce({
        id: "coupon_to_del",
        code: "EXPIRED",
        descriptionAr: null,
        discountType: "PERCENTAGE",
        discountValue: 10,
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

      const res = await deleteAdminCoupon("coupon_to_del", TEST_ADMIN_ID);
      expect(res.success).toBe(true);
      expect(res.id).toBe("coupon_to_del");
      expect(prisma.promotionCoupon.delete).toHaveBeenCalledWith({
        where: { id: "coupon_to_del" },
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "DELETE_COUPON",
          entityId: "coupon_to_del",
        }),
      });
    });
  });

});
