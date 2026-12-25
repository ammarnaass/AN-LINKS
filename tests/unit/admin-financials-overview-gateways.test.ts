import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getFinancialOverview, getAdminGateways, updateAdminGateway } from "@/features/admin/server/admin-financials.service";
import { decryptSecret } from "@/shared/lib/crypto";
import { prisma } from "@/shared/db";
import { TEST_KEY, TEST_ADMIN_ID } from "./admin-financials-test.helpers";

vi.mock("@/shared/db", async () => {
  const { createMockFinancialsPrisma: factory } = await import("./admin-financials-test.helpers");
  return { prisma: factory() };
});

describe("Admin Financials — Overview & Gateways", () => {
  const originalEnv = process.env.PAYMENT_ENCRYPTION_KEY;
  beforeEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = TEST_KEY; vi.clearAllMocks(); });
  afterEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = originalEnv; });

  describe("getFinancialOverview", () => {
    it("aggregates counts and revenue correctly", async () => {
      // Mock counts
      vi.mocked(prisma.paymentGateway.count)
        .mockResolvedValueOnce(9) // totalGateways
        .mockResolvedValueOnce(6); // activeGateways
      vi.mocked(prisma.subscriptionPlan.count).mockResolvedValueOnce(4);
      vi.mocked(prisma.currencyConfig.count).mockResolvedValueOnce(5);
      vi.mocked(prisma.promotionCoupon.count).mockResolvedValueOnce(12);
      vi.mocked(prisma.financialInvoice.count).mockResolvedValueOnce(150);
      vi.mocked(prisma.financialInvoice.aggregate).mockResolvedValueOnce({
        _sum: { amountTotal: 28500.5 },
      } as any);

      const overview = await getFinancialOverview();

      expect(overview).toEqual({
        totalGateways: 9,
        activeGateways: 6,
        totalPlans: 4,
        totalCurrencies: 5,
        totalCoupons: 12,
        totalInvoices: 150,
        totalRevenue: 28500.5,
        reportingCurrency: "USD",
      });

      expect(prisma.paymentGateway.count).toHaveBeenCalledTimes(2);
      expect(prisma.paymentGateway.count).toHaveBeenNthCalledWith(2, {
        where: { isEnabled: true },
      });
      expect(prisma.financialInvoice.aggregate).toHaveBeenCalledWith({
        _sum: { amountTotal: true },
        where: { status: "PAID", isSandbox: false },
      });
    });

    it("defaults totalRevenue to 0 when no paid invoices exist", async () => {
      vi.mocked(prisma.paymentGateway.count).mockResolvedValue(0);
      vi.mocked(prisma.subscriptionPlan.count).mockResolvedValue(0);
      vi.mocked(prisma.currencyConfig.count).mockResolvedValue(0);
      vi.mocked(prisma.promotionCoupon.count).mockResolvedValue(0);
      vi.mocked(prisma.financialInvoice.count).mockResolvedValue(0);
      vi.mocked(prisma.financialInvoice.aggregate).mockResolvedValueOnce({
        _sum: { amountTotal: null },
      } as any);

      const overview = await getFinancialOverview();
      expect(overview.totalRevenue).toBe(0);
    });
  });

  describe("getAdminGateways", () => {
    it("returns gateways formatted with secret key indicators", async () => {
      const now = new Date();
      vi.mocked(prisma.paymentGateway.findMany).mockResolvedValueOnce([
        {
          id: "gw_1",
          code: "mada",
          nameAr: "مدى",
          nameEn: "Mada",
          category: "NATIONAL",
          isEnabled: true,
          isTestMode: false,
          publishableKey: "pk_live_mada_123",
          secretKeyEncrypted: "encrypted_secret_data",
          webhookSecret: "whsec_mada_secret",
          feePercentage: 1.0,
          feeFixed: 1.0,
          feeFixedCurrency: "SAR",
          supportedCurrencies: ["SAR"],
          sortOrder: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "gw_2",
          code: "tamara",
          nameAr: "تمارا",
          nameEn: "Tamara",
          category: "BNPL",
          isEnabled: false,
          isTestMode: true,
          publishableKey: null,
          secretKeyEncrypted: null,
          webhookSecret: null,
          feePercentage: 5.0,
          feeFixed: 0.0,
          feeFixedCurrency: "SAR",
          supportedCurrencies: ["SAR", "AED"],
          sortOrder: 2,
          createdAt: now,
          updatedAt: now,
        },
      ]);

      const result = await getAdminGateways();

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: "gw_1",
        code: "mada",
        nameAr: "مدى",
        nameEn: "Mada",
        category: "NATIONAL",
        isEnabled: true,
        isTestMode: false,
        publishableKey: "pk_live_mada_123",
        hasSecretKey: true,
        hasWebhookSecret: true,
        feePercentage: 1.0,
        feeFixed: 1.0,
        feeFixedCurrency: "SAR",
        supportedCurrencies: ["SAR"],
        sortOrder: 1,
        updatedAt: now.toISOString(),
      });
      expect(result[1].hasSecretKey).toBe(false);
      expect(result[1].hasWebhookSecret).toBe(false);
    });
  });

  describe("updateAdminGateway", () => {
    it("encrypts unmasked secret key and creates audit log", async () => {
      const now = new Date();
      vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
        id: "gw_stripe",
        code: "stripe",
        nameAr: "سترايب",
        nameEn: "Stripe",
        category: "INTERNATIONAL",
        isEnabled: false,
        isTestMode: true,
        publishableKey: "pk_test_old",
        secretKeyEncrypted: null,
        webhookSecret: null,
        feePercentage: 2.9,
        feeFixed: 1.0,
        feeFixedCurrency: "USD",
        supportedCurrencies: ["USD"],
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
      });

      (vi.mocked(prisma.paymentGateway.update) as any).mockImplementationOnce(async ({ data }: any) => ({
        id: "gw_stripe",
        code: "stripe",
        nameAr: "سترايب",
        nameEn: "Stripe",
        category: "INTERNATIONAL",
        isEnabled: data.isEnabled as boolean ?? false,
        isTestMode: data.isTestMode as boolean ?? true,
        publishableKey: data.publishableKey as string ?? "pk_live_new",
        secretKeyEncrypted: data.secretKeyEncrypted as string ?? null,
        webhookSecret: data.webhookSecret as string ?? null,
        feePercentage: 2.9,
        feeFixed: 1.0,
        feeFixedCurrency: "USD",
        supportedCurrencies: ["USD", "SAR"],
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
      }));

      const rawSecret = "sk_live_verySecretKey123456789";
      const result = await updateAdminGateway(
        "gw_stripe",
        {
          id: "gw_stripe",
          isEnabled: true,
          publishableKey: "pk_live_new",
          secretKey: rawSecret,
          webhookSecret: "whsec_live_webhook_secret",
        },
        TEST_ADMIN_ID
      );

      expect(result.isEnabled).toBe(true);
      expect(result.hasSecretKey).toBe(true);
      expect(result.hasWebhookSecret).toBe(true);

      // Verify what was sent to prisma.paymentGateway.update
      expect(prisma.paymentGateway.update).toHaveBeenCalledTimes(1);
      const updateCall = vi.mocked(prisma.paymentGateway.update).mock.calls[0][0];
      const encryptedValue = updateCall.data.secretKeyEncrypted as string;

      // Ensure it is encrypted format and decrypts back to original secret
      expect(encryptedValue).toMatch(/^[0-9a-fA-F]{24}:[0-9a-fA-F]{32}:[0-9a-fA-F]+$/);
      expect(decryptSecret(encryptedValue)).toBe(rawSecret);

      // Verify audit log creation
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          adminId: TEST_ADMIN_ID,
          action: "UPDATE_GATEWAY",
          entity: "PaymentGateway",
          entityId: "gw_stripe",
        }),
      });
    });

    it("does not re-encrypt or overwrite secret key when masked key is passed", async () => {
      const now = new Date();
      vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
        id: "gw_stripe",
        code: "stripe",
        nameAr: "سترايب",
        nameEn: "Stripe",
        category: "INTERNATIONAL",
        isEnabled: true,
        isTestMode: false,
        publishableKey: "pk_live_123",
        secretKeyEncrypted: "existing_encrypted_secret",
        webhookSecret: "whsec_existing",
        feePercentage: 2.9,
        feeFixed: 1.0,
        feeFixedCurrency: "USD",
        supportedCurrencies: ["USD"],
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
      });

      vi.mocked(prisma.paymentGateway.update).mockResolvedValueOnce({
        id: "gw_stripe",
        code: "stripe",
        nameAr: "سترايب",
        nameEn: "Stripe",
        category: "INTERNATIONAL",
        isEnabled: true,
        isTestMode: false,
        publishableKey: "pk_live_123",
        secretKeyEncrypted: "existing_encrypted_secret",
        webhookSecret: "whsec_existing",
        feePercentage: 3.5,
        feeFixed: 1.0,
        feeFixedCurrency: "USD",
        supportedCurrencies: ["USD"],
        sortOrder: 5,
        createdAt: now,
        updatedAt: now,
      });

      await updateAdminGateway(
        "gw_stripe",
        {
          id: "gw_stripe",
          secretKey: "sk_live_••••••••3a8f", // masked!
          feePercentage: 3.5,
        },
        TEST_ADMIN_ID
      );

      const updateCall = vi.mocked(prisma.paymentGateway.update).mock.calls[0][0];
      // secretKeyEncrypted should NOT be updated because it contained bullets
      expect(updateCall.data.secretKeyEncrypted).toBeUndefined();
      expect(updateCall.data.feePercentage).toBe(3.5);
    });

    it("throws an error if the gateway is not found", async () => {
      vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce(null);

      await expect(
        updateAdminGateway("missing_gw", { id: "missing_gw" }, TEST_ADMIN_ID)
      ).rejects.toThrow(/بوابة الدفع غير موجودة/);
    });
  });

});
