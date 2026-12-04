import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { validateCreatorCoupon } from "@/features/products/server/creator-coupon.service";
import { applyImmediateOrderPaidEffectsTx } from "@/features/products/server/checkout-fulfillment.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    creatorCoupon: {
      findUnique: vi.fn(),
    },
    digitalOrder: {
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Phase 11 Task 3: Creator Store Coupons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calculates PERCENT discount accurately", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_1",
      creatorId: "cr_1",
      productId: null,
      code: "EID20",
      discountType: "PERCENT",
      discountValue: 20,
      maxUses: 50,
      usedCount: 5,
      expiresAt: null,
      isActive: true,
    } as any);

    const res = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: " eid20 ",
      originalAmount: 250,
    });

    expect(res).toEqual({
      valid: true,
      couponId: "cpn_1",
      code: "EID20",
      discountAmount: 50,
      finalAmount: 200,
    });
  });

  it("clamps FIXED discount at zero without negative total", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_2",
      creatorId: "cr_1",
      productId: "prod_1",
      code: "SAVE100",
      discountType: "FIXED",
      discountValue: 100,
      maxUses: null,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    } as any);

    const res = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "SAVE100",
      originalAmount: 70,
    });

    expect(res).toMatchObject({
      valid: true,
      discountAmount: 70,
      finalAmount: 0,
    });
  });

  it("rejects expired, maxed-out, or product-mismatched coupons", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_exp",
      creatorId: "cr_1",
      productId: null,
      code: "OLD",
      discountType: "PERCENT",
      discountValue: 10,
      maxUses: null,
      usedCount: 0,
      expiresAt: new Date("2020-01-01T00:00:00Z"),
      isActive: true,
    } as any);

    const exp = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "OLD",
      originalAmount: 100,
    });
    expect(exp.valid).toBe(false);

    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_max",
      creatorId: "cr_1",
      productId: "prod_other",
      code: "VIP",
      discountType: "PERCENT",
      discountValue: 15,
      maxUses: 1,
      usedCount: 1,
      expiresAt: null,
      isActive: true,
    } as any);

    const mismatch = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "VIP",
      originalAmount: 100,
    });
    expect(mismatch.valid).toBe(false);
  });

  it("blocks creator coupon when usedCount + active recent PENDING orders reach maxUses", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_pending",
      creatorId: "cr_1",
      productId: null,
      code: "LAST1",
      discountType: "PERCENT",
      discountValue: 50,
      maxUses: 1,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    } as any);
    vi.mocked(prisma.digitalOrder.count).mockResolvedValueOnce(1);

    const res = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "LAST1",
      originalAmount: 100,
    });
    expect(res.valid).toBe(false);
  });

  it("uses conditional atomic updateMany on CreatorCoupon and throws COUPON_LIMIT_REACHED on race loss", async () => {
    const tx = {
      digitalProduct: { update: vi.fn().mockResolvedValue({}), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorCoupon: {
        findFirst: vi.fn().mockResolvedValue({ maxUses: 1, usedCount: 0 }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };

    await expect(
      applyImmediateOrderPaidEffectsTx({
        tx: tx as unknown as Parameters<typeof applyImmediateOrderPaidEffectsTx>[0]["tx"],
        productId: "prod_1",
        productTitle: "Test",
        creatorId: "cr_1",
        orderId: "ord_1",
        currency: "SAR",
        appliedCouponCode: "RACE1",
        isSandboxOrder: false,
        creatorNetAmount: 50,
      })
    ).rejects.toThrow("COUPON_LIMIT_REACHED");

    expect(tx.creatorCoupon.updateMany).toHaveBeenCalledWith({
      where: {
        creatorId: "cr_1",
        code: "RACE1",
        OR: [{ maxUses: null }, { usedCount: { lt: 1 } }],
      },
      data: { usedCount: { increment: 1 } },
    });
  });

  it("caps CreatorCoupon atomically on live webhook capture without crashing already-paid webhook", async () => {
    const pendingOrder = {
      id: "ord_live_cpn",
      productId: "prod_1",
      creatorId: "cr_1",
      buyerEmail: "buyer@example.com",
      amount: 50,
      currency: "SAR",
      status: "PENDING",
      gatewayCode: "moyasar",
      isSandbox: false,
      creatorNetAmount: 45,
      couponCode: "PROMO1",
      createdAt: new Date(),
      product: { id: "prod_1", title: "Book", productType: "DIGITAL", fileUrl: "https://cdn.example/book.pdf" },
    };
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(pendingOrder as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([]);

    const txCouponUpdateMany = vi.fn().mockResolvedValue({ count: 0 });
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) =>
      fn({
        digitalOrder: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          update: vi.fn().mockResolvedValue({ ...pendingOrder, status: "PAID" }),
          findMany: vi.fn().mockResolvedValue([]),
        },
        digitalProduct: { update: vi.fn().mockResolvedValue({}) },
        creatorCoupon: {
          findFirst: vi.fn().mockResolvedValue({ maxUses: 1 }),
          updateMany: txCouponUpdateMany,
        },
        creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
      })
    );

    const res = await captureDigitalOrderByGatewayTxId("tx_live_cpn");
    expect(res?.alreadyPaid).toBe(false);
    expect(txCouponUpdateMany).toHaveBeenCalledWith({
      where: {
        creatorId: "cr_1",
        code: "PROMO1",
        OR: [{ maxUses: null }, { usedCount: { lt: 1 } }],
      },
      data: { usedCount: { increment: 1 } },
    });
  });
});
