import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  detectCurrencyFromCountry,
  calculateRemainingTime,
  convertAndFormatPrice,
} from "@/features/scarcity/server/geo-pricing.service";
import { applyImmediateOrderPaidEffectsTx } from "@/features/products/server/checkout-fulfillment.service";
import { createChildBumpOrderTx } from "@/features/products/server/order-bump.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/orders/server/payment-capture.service";
import { prisma } from "@/shared/db";

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Dynamic Scarcity and Geo-Pricing Engine", () => {
  describe("detectCurrencyFromCountry", () => {
    it("maps GCC country codes to regional currencies", () => {
      expect(detectCurrencyFromCountry("SA")).toBe("SAR");
      expect(detectCurrencyFromCountry("AE")).toBe("AED");
      expect(detectCurrencyFromCountry("KW")).toBe("KWD");
      expect(detectCurrencyFromCountry("QA")).toBe("QAR");
      expect(detectCurrencyFromCountry("BH")).toBe("BHD");
      expect(detectCurrencyFromCountry("OM")).toBe("OMR");
    });

    it("maps US/GB to USD and defaults to SAR", () => {
      expect(detectCurrencyFromCountry("US")).toBe("USD");
      expect(detectCurrencyFromCountry("GB")).toBe("USD");
      expect(detectCurrencyFromCountry("UNKNOWN")).toBe("SAR");
      expect(detectCurrencyFromCountry(null)).toBe("SAR");
    });
  });

  describe("calculateRemainingTime", () => {
    it("calculates positive remaining time accurately", () => {
      const now = new Date("2026-11-27T12:00:00Z");
      const endsAt = new Date("2026-11-27T14:30:15Z");

      const time = calculateRemainingTime(endsAt, now);
      expect(time.isExpired).toBe(false);
      expect(time.hours).toBe(2);
      expect(time.minutes).toBe(30);
      expect(time.seconds).toBe(15);
      expect(time.totalSeconds).toBe(2 * 3600 + 30 * 60 + 15);
    });

    it("returns isExpired: true when endsAt is in the past", () => {
      const now = new Date("2026-11-27T12:00:00Z");
      const endsAt = new Date("2026-11-27T10:00:00Z");

      const time = calculateRemainingTime(endsAt, now);
      expect(time.isExpired).toBe(true);
      expect(time.totalSeconds).toBe(0);
      expect(time.hours).toBe(0);
      expect(time.minutes).toBe(0);
      expect(time.seconds).toBe(0);
    });
  });

  describe("convertAndFormatPrice", () => {
    it("keeps price intact when from and to currencies match", () => {
      const res = convertAndFormatPrice(100, "SAR", "SAR");
      expect(res.convertedPrice).toBe(100);
      expect(res.targetCurrency).toBe("SAR");
      expect(res.isEstimated).toBe(false);
      expect(res.formattedText).toContain("ر.س");
    });

    it("converts SAR to USD accurately with estimated flag", () => {
      const res = convertAndFormatPrice(100, "SAR", "USD");
      // 100 / 3.7508 * 1.0 = 26.66
      expect(res.convertedPrice).toBe(26.66);
      expect(res.targetCurrency).toBe("USD");
      expect(res.isEstimated).toBe(true);
      expect(res.formattedText).toContain("$");
    });

    it("converts SAR to AED and KWD accurately respecting ISO-4217 decimals", () => {
      const resAed = convertAndFormatPrice(100, "SAR", "AED");
      expect(resAed.convertedPrice).toBe(97.91);
      expect(resAed.targetCurrency).toBe("AED");

      const resKwd = convertAndFormatPrice(100, "SAR", "KWD");
      expect(resKwd.convertedPrice).toBe(8.198);
      expect(resKwd.targetCurrency).toBe("KWD");
    });
  });

  describe("Atomic Stock Limit Concurrency Guards", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("uses conditional atomic updateMany in applyImmediateOrderPaidEffectsTx and throws STOCK_EXHAUSTED when count is 0", async () => {
      const tx = {
        digitalProduct: {
          findUnique: vi.fn().mockResolvedValue({ salesCount: 4, stockLimit: 5 }),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        creatorLedgerEntry: { upsert: vi.fn() },
      };

      await expect(
        applyImmediateOrderPaidEffectsTx({
          tx: tx as unknown as Parameters<typeof applyImmediateOrderPaidEffectsTx>[0]["tx"],
          productId: "prod_limited",
          productTitle: "Limited Kit",
          creatorId: "cr_1",
          orderId: "ord_1",
          currency: "SAR",
          appliedCouponCode: null,
          isSandboxOrder: false,
          creatorNetAmount: 90,
          stockLimit: 5,
        })
      ).rejects.toThrow("STOCK_EXHAUSTED");

      expect(tx.digitalProduct.updateMany).toHaveBeenCalledWith({
        where: {
          id: "prod_limited",
          OR: [{ stockLimit: null }, { salesCount: { lt: 5 } }],
        },
        data: { salesCount: { increment: 1 } },
      });
      expect(tx.digitalProduct.update).not.toHaveBeenCalled();
    });

    it("enforces atomic stockLimit on child bump product in createChildBumpOrderTx", async () => {
      const tx = {
        digitalOrder: { create: vi.fn().mockResolvedValue({ id: "ord_bump_1" }) },
        digitalProduct: { update: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        creatorLedgerEntry: { upsert: vi.fn() },
      };

      await expect(
        createChildBumpOrderTx({
          tx: tx as unknown as Parameters<typeof createChildBumpOrderTx>[0]["tx"],
          mainProduct: { id: "prod_main", creatorId: "cr_1", currency: "SAR" } as any,
          bumpProduct: {
            id: "prod_bump_lim",
            creatorId: "cr_1",
            title: "Limited Bump",
            price: 30,
            currency: "SAR",
            productType: "DIGITAL",
            fileUrl: "https://cdn.example/b.pdf",
            stockLimit: 2,
          } as any,
          parentOrderId: "ord_parent_1",
          buyerEmail: "buyer@example.com",
          bumpPrice: 20,
          gatewayCode: "free",
          gatewayTxId: "tx_1",
          clientReferenceId: "ref_1",
          isSandbox: false,
          platformCommissionRate: 5,
          isPendingLive: false,
        })
      ).rejects.toThrow("STOCK_EXHAUSTED");

      expect(tx.digitalProduct.updateMany).toHaveBeenCalledWith({
        where: {
          id: "prod_bump_lim",
          OR: [{ stockLimit: null }, { salesCount: { lt: 2 } }],
        },
        data: { salesCount: { increment: 1 } },
      });
    });

    it("enforces atomic stockLimit on main product and child bump during live webhook capture", async () => {
      const parentOrder = {
        id: "ord_cap_1",
        productId: "prod_cap_1",
        creatorId: "cr_1",
        buyerEmail: "buyer@example.com",
        amount: 100,
        currency: "SAR",
        status: "PENDING",
        gatewayCode: "moyasar",
        isSandbox: false,
        creatorNetAmount: 95,
        createdAt: new Date(),
        product: {
          id: "prod_cap_1",
          title: "Limited Book",
          productType: "DIGITAL",
          fileUrl: "https://cdn.example/book.pdf",
          stockLimit: 3,
        },
      };

      vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(parentOrder as any);
      vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([]);
      const txUpdateMany = vi.fn().mockResolvedValue({ count: 0 });
      vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) =>
        fn({
          digitalOrder: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            update: vi.fn().mockResolvedValue({ ...parentOrder, status: "PAID" }),
            findMany: vi.fn().mockResolvedValue([]),
          },
          digitalProduct: {
            update: vi.fn(),
            updateMany: txUpdateMany,
          },
          creatorLedgerEntry: { upsert: vi.fn() },
        })
      );

      await expect(captureDigitalOrderByGatewayTxId("tx_cap_stock")).resolves.toMatchObject({
        alreadyPaid: false,
        stockExhaustedRefunded: true,
      });
      expect(txUpdateMany).toHaveBeenCalledWith({
        where: {
          id: "prod_cap_1",
          OR: [{ stockLimit: null }, { salesCount: { lt: 3 } }],
        },
        data: { salesCount: { increment: 1 } },
      });
    });
  });
});
