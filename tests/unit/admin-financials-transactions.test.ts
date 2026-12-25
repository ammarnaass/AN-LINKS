import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAdminTransactions, refundAdminInvoice } from "@/features/admin/server/admin-financials.service";
import * as financialsBarrel from "@/features/admin/server/financials";
import { prisma } from "@/shared/db";
import { TEST_KEY, TEST_ADMIN_ID } from "./admin-financials-test.helpers";

vi.mock("@/shared/db", async () => {
  const { createMockFinancialsPrisma: factory } = await import("./admin-financials-test.helpers");
  return { prisma: factory() };
});

describe("Admin Financials — Transactions, Refunds & Barrel", () => {
  const originalEnv = process.env.PAYMENT_ENCRYPTION_KEY;
  beforeEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = TEST_KEY; vi.clearAllMocks(); });
  afterEach(() => { process.env.PAYMENT_ENCRYPTION_KEY = originalEnv; });

  describe("getAdminTransactions", () => {
    it("returns paginated transactions with user customerName and email", async () => {
      const now = new Date();
      vi.mocked(prisma.financialInvoice.findMany).mockResolvedValueOnce([
        {
          id: "inv_001",
          invoiceNumber: "INV-2026-0001",
          userId: "user_faisal",
          amountSubtotal: 100,
          discountAmount: 15,
          taxAmount: 12.75,
          amountTotal: 97.75,
          currency: "SAR",
          gatewayCode: "mada",
          gatewayTxId: "tx_mada_98765",
          status: "PAID",
          pdfUrl: "/invoices/inv_001.pdf",
          createdAt: now,
          user: {
            id: "user_faisal",
            username: "faisal",
            email: "faisal@example.com",
            profile: {
              displayName: "فيصل الشمري",
            },
          },
        },
      ] as any);
      vi.mocked(prisma.financialInvoice.count).mockResolvedValueOnce(45);

      const res = await getAdminTransactions({ page: 2, limit: 10, status: "PAID", gateway: "mada" });

      expect(res.total).toBe(45);
      expect(res.page).toBe(2);
      expect(res.limit).toBe(10);
      expect(res.totalPages).toBe(5);
      expect(res.items).toHaveLength(1);
      expect(res.items[0].customerName).toBe("فيصل الشمري");
      expect(res.items[0].customerEmail).toBe("faisal@example.com");
      expect(res.items[0].amountTotal).toBe(97.75);

      expect(prisma.financialInvoice.findMany).toHaveBeenCalledWith({
        where: {
          status: "PAID",
          gatewayCode: "mada",
        },
        skip: 10,
        take: 10,
        orderBy: { createdAt: "desc" },
        include: expect.any(Object),
      });
    });
  });

  describe("refundAdminInvoice", () => {
    it("successfully refunds a paid invoice and logs audit", async () => {
      vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce({
        id: "inv_123",
        invoiceNumber: "INV-2026-0099",
        amountTotal: 150.0,
        status: "PAID",
      } as any);

      vi.mocked(prisma.financialInvoice.update).mockResolvedValueOnce({
        id: "inv_123",
        invoiceNumber: "INV-2026-0099",
        amountTotal: 150.0,
        status: "REFUNDED",
      } as any);

      const result = await refundAdminInvoice("inv_123", "Customer requested cancellation", TEST_ADMIN_ID);

      expect(result.success).toBe(true);
      expect(result.invoiceId).toBe("inv_123");
      expect(result.status).toBe("REFUNDED");
      expect(result.refundedAmount).toBe(150.0);
      expect(prisma.financialInvoice.update).toHaveBeenCalledWith({
        where: { id: "inv_123" },
        data: { status: "REFUNDED" },
      });
      expect(prisma.financialAuditLog.create).toHaveBeenCalledWith({
        data: {
          adminId: TEST_ADMIN_ID,
          action: "REFUND_INVOICE",
          entity: "FinancialInvoice",
          entityId: "inv_123",
          details: {
            reason: "Customer requested cancellation",
            amount: 150.0,
            invoiceNumber: "INV-2026-0099",
          },
        },
      });
    });

    it("throws an error if the invoice does not exist", async () => {
      vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce(null);

      await expect(
        refundAdminInvoice("inv_nonexistent", "reason", TEST_ADMIN_ID)
      ).rejects.toThrow("الفاتورة غير موجودة: inv_nonexistent");
    });

    it("throws an error if the invoice is already refunded", async () => {
      vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce({
        id: "inv_already_refunded",
        status: "REFUNDED",
      } as any);

      await expect(
        refundAdminInvoice("inv_already_refunded", "reason", TEST_ADMIN_ID)
      ).rejects.toThrow("تم استرجاع هذه الفاتورة مسبقاً");
    });
  });

  describe("Modular Sub-services Re-export Verification", () => {
    it("ensures all sub-service functions are exported via @/features/admin/server/financials", () => {
      expect(typeof financialsBarrel.logFinancialAudit).toBe("function");
      expect(typeof financialsBarrel.getFinancialOverview).toBe("function");
      expect(typeof financialsBarrel.getAdminGateways).toBe("function");
      expect(typeof financialsBarrel.updateAdminGateway).toBe("function");
      expect(typeof financialsBarrel.getAdminPlans).toBe("function");
      expect(typeof financialsBarrel.upsertAdminPlan).toBe("function");
      expect(typeof financialsBarrel.deleteAdminPlan).toBe("function");
      expect(typeof financialsBarrel.updateAdminPlanQuotas).toBe("function");
      expect(typeof financialsBarrel.getAdminCurrencies).toBe("function");
      expect(typeof financialsBarrel.updateAdminCurrency).toBe("function");
      expect(typeof financialsBarrel.getAdminCoupons).toBe("function");
      expect(typeof financialsBarrel.createAdminCoupon).toBe("function");
      expect(typeof financialsBarrel.toggleAdminCoupon).toBe("function");
      expect(typeof financialsBarrel.deleteAdminCoupon).toBe("function");
      expect(typeof financialsBarrel.getAdminTransactions).toBe("function");
      expect(typeof financialsBarrel.refundAdminInvoice).toBe("function");
    });
  });

});
