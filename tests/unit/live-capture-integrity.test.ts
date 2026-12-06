import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import {
  resolveEffectiveProductPrice,
  assertProductStockAvailable,
} from "@/features/scarcity/server/geo-pricing.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import * as webPushService from "@/features/notifications/server/web-push.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    digitalProduct: {
      update: vi.fn(),
    },
    creatorLedgerEntry: {
      upsert: vi.fn(),
      create: vi.fn(),
    },
    affiliateLink: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    affiliateConversion: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewSale: vi.fn().mockResolvedValue({ sent: 1, pruned: 0 }),
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue({ sent: 1, pruned: 0 }),
}));

describe("Task 1: Live Capture Integrity, Scarcity Guard & Affiliate Neutrality", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("applies flashSalePrice only when scarcity flash sale is active and unexpired", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(
      resolveEffectiveProductPrice(
        {
          price: 200,
          isScarcityActive: true,
          flashSalePrice: 99,
          flashSaleEndsAt: new Date("2026-11-29T15:00:00Z"),
        },
        now
      )
    ).toBe(99);

    expect(
      resolveEffectiveProductPrice(
        {
          price: 200,
          isScarcityActive: true,
          flashSalePrice: 99,
          flashSaleEndsAt: new Date("2026-11-29T10:00:00Z"),
        },
        now
      )
    ).toBe(200);
  });

  it("throws STOCK_EXHAUSTED when salesCount reaches stockLimit", () => {
    expect(() =>
      assertProductStockAvailable({ stockLimit: 10, salesCount: 10 })
    ).toThrow("STOCK_EXHAUSTED");

    expect(() =>
      assertProductStockAvailable({ stockLimit: 10, salesCount: 9 })
    ).not.toThrow();
  });

  it("debits creator ledger symmetrically when attributing affiliate commission", async () => {
    vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce({
      id: "link_1",
      affiliateCode: "ALI20",
      affiliateUserId: "aff_user",
      isActive: true,
      customRate: null,
      program: {
        userId: "creator_1",
        isEnabled: true,
        allowSelfReferrals: false,
        defaultCommissionRate: 20,
      },
    } as any);

    const mockConv = {
      id: "conv_1",
      linkId: "link_1",
      orderId: "ord_1",
      bookingId: null,
      grossAmount: 100,
      commissionRate: 20,
      commissionAmount: 20,
      currency: "SAR",
      status: "APPROVED",
      createdAt: new Date(),
    };
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConv, {}, {}, {}] as any);

    const conv = await recordAffiliateConversionIfAttributed({
      orderId: "ord_1",
      creatorId: "creator_1",
      grossAmount: 100,
      refCode: "ALI20",
    });

    expect(conv?.commissionAmount).toBe(20);
    expect(prisma.creatorLedgerEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "aff_user",
          type: "CREDIT",
          amount: 20,
        }),
      })
    );
    expect(prisma.creatorLedgerEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "creator_1",
          type: "DEBIT",
          sourceType: "AFFILIATE_COMMISSION_DEDUCTION",
          amount: 20,
          idempotencyKey: "aff_debit_link_1_ord_1",
        }),
      })
    );
    expect(webPushService.notifyNewAffiliateCommission).toHaveBeenCalledWith(
      "aff_user",
      expect.objectContaining({ amount: 20, linkCode: "ALI20" })
    );
  });

  it("captures child Order Bump orders, attributes live affiliate, and sends Web Push on webhook capture", async () => {
    const parentOrder = {
      id: "ord_parent",
      productId: "prod_main",
      creatorId: "creator_1",
      buyerEmail: "buyer@example.com",
      amount: 100,
      currency: "SAR",
      status: "PENDING",
      gatewayCode: "moyasar",
      gatewayTxId: "tx_live_1",
      isSandbox: false,
      creatorNetAmount: 95,
      affiliateCode: "PARTNER10",
      createdAt: new Date(),
      product: {
        id: "prod_main",
        title: "الكتاب الأساسي",
        productType: "DIGITAL",
        fileUrl: "https://cdn.anlinks.dev/main.pdf",
      },
    };

    const childBump = {
      id: "ord_bump",
      productId: "prod_bump",
      creatorId: "creator_1",
      amount: 30,
      currency: "SAR",
      status: "PENDING",
      isSandbox: false,
      creatorNetAmount: 28,
      product: {
        id: "prod_bump",
        title: "قوالب إضافية",
        productType: "DIGITAL",
        fileUrl: "https://cdn.anlinks.dev/bump.zip",
      },
    };

    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(parentOrder as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) => {
      const tx = {
        digitalOrder: {
          update: vi.fn().mockResolvedValue({ ...parentOrder, status: "PAID" }),
          findMany: vi.fn().mockResolvedValue([childBump]),
        },
        digitalProduct: {
          update: vi.fn().mockResolvedValue({}),
        },
        creatorLedgerEntry: {
          upsert: vi.fn().mockResolvedValue({}),
        },
      };
      const out = await fn(tx);
      expect(tx.digitalOrder.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "ord_bump" }, data: expect.objectContaining({ status: "PAID" }) })
      );
      expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { idempotencyKey: "order_bump:ord_bump" },
        })
      );
      return out;
    });

    vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce(null);

    const res = await captureDigitalOrderByGatewayTxId("tx_live_1");
    expect(res?.alreadyPaid).toBe(false);
    expect(webPushService.notifyNewSale).toHaveBeenCalledWith(
      "creator_1",
      expect.objectContaining({
        productTitle: "الكتاب الأساسي",
        orderId: "ord_parent",
      })
    );
  });
});
