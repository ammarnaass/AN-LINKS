import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { prisma } from "@/shared/db";
import {
  resolveOrderBumpForCheckout,
  createChildBumpOrderTx,
} from "@/features/products/server/order-bump.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";

describe("Order Bumps & AOV Maximization Engine", () => {
  const testEmail = `bump_test_${Date.now()}@anlinks.dev`;
  let testUserId = "";
  let mainProductId = "";
  let bumpProductId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        username: `bump_${Date.now()}`,
        role: "USER",
        profile: { create: { displayName: "مبدع المنتجات الرقمية" } },
      },
    });
    testUserId = user.id;

    const bump = await prisma.digitalProduct.create({
      data: {
        creatorId: testUserId,
        title: "ملخص تنفيذي حصري (Bump Item)",
        price: 25.0,
        currency: "SAR",
        productType: "DIGITAL",
        fileUrl: "https://anlinks.com/files/summary.pdf",
        isActive: true,
      },
    });
    bumpProductId = bump.id;

    const main = await prisma.digitalProduct.create({
      data: {
        creatorId: testUserId,
        title: "دورة القيادة التنفيذية المتقدمة",
        price: 100.0,
        currency: "SAR",
        productType: "DIGITAL",
        fileUrl: "https://anlinks.com/files/course.zip",
        isActive: true,
        isOrderBumpActive: true,
        orderBumpProductId: bumpProductId,
        bumpPrice: 15.0, // Discounted from 25 to 15 SAR
        bumpHeadline: "⚡ أضف الملخص التنفيذي بخصم 40%!",
        bumpDescription: "ملف PDF يحتوي على أهم 100 نصيحة تنفيذية تلخص الدورة.",
      },
    });
    mainProductId = main.id;
  });

  afterAll(async () => {
    if (testUserId) {
      await prisma.digitalOrder.deleteMany({ where: { creatorId: testUserId } }).catch(() => {});
      await prisma.digitalProduct.deleteMany({ where: { creatorId: testUserId } }).catch(() => {});
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("resolves order bump correctly based on customer selection", async () => {
    const mainProduct = await prisma.digitalProduct.findUniqueOrThrow({ where: { id: mainProductId } });

    // 1. Customer opts out
    const withoutBump = await resolveOrderBumpForCheckout(mainProduct, false);
    expect(withoutBump.hasBump).toBe(false);
    expect(withoutBump.totalAmount).toBe(100.0);
    expect(withoutBump.bumpProduct).toBeNull();

    // 2. Customer selects the bump offer
    const withBump = await resolveOrderBumpForCheckout(mainProduct, true);
    expect(withBump.hasBump).toBe(true);
    expect(withBump.bumpProduct?.id).toBe(bumpProductId);
    expect(withBump.bumpPrice).toBe(15.0);
    expect(withBump.totalAmount).toBe(115.0);
  });

  it("atomically creates child bump order linked to parent order", async () => {
    const mainProduct = await prisma.digitalProduct.findUniqueOrThrow({ where: { id: mainProductId } });
    const bumpProduct = await prisma.digitalProduct.findUniqueOrThrow({ where: { id: bumpProductId } });

    const parentOrder = await prisma.digitalOrder.create({
      data: {
        productId: mainProduct.id,
        creatorId: testUserId,
        buyerEmail: "buyer@example.com",
        amount: mainProduct.price,
        currency: "SAR",
        status: "PAID",
        clientReferenceId: `ord_parent_${Date.now()}`,
        isSandbox: true,
      },
    });

    const childBumpOrder = await createChildBumpOrderTx({
      tx: prisma,
      mainProduct,
      bumpProduct,
      parentOrderId: parentOrder.id,
      buyerEmail: "buyer@example.com",
      bumpPrice: 15.0,
      gatewayCode: "mada",
      gatewayTxId: parentOrder.clientReferenceId!,
      clientReferenceId: parentOrder.clientReferenceId!,
      isSandbox: false,
      platformCommissionRate: 5.0,
      isPendingLive: false,
    });

    expect(childBumpOrder.id).toBeDefined();
    expect(childBumpOrder.isOrderBump).toBe(true);
    expect(childBumpOrder.parentOrderId).toBe(parentOrder.id);
    expect(childBumpOrder.amount).toBe(15.0);
    expect(childBumpOrder.productId).toBe(bumpProductId);

    // Verify bump product sales count was incremented for live orders
    const refreshedBump = await prisma.digitalProduct.findUnique({ where: { id: bumpProductId } });
    expect(refreshedBump?.salesCount).toBeGreaterThanOrEqual(1);

    // Verify querying by parentOrderId finds child bump order
    const childOrders = await prisma.digitalOrder.findMany({
      where: { parentOrderId: parentOrder.id },
    });
    expect(childOrders).toHaveLength(1);
    expect(childOrders[0].id).toBe(childBumpOrder.id);
  });

  it("filters parentOrderId: null in captureDigitalOrderByGatewayTxId so child bump rows never shadow parent capture", async () => {
    const parentRow = {
      id: "ord_parent_guard",
      productId: "prod_main",
      creatorId: "creator_1",
      buyerEmail: "buyer@example.com",
      amount: 100,
      currency: "SAR",
      status: "PENDING",
      parentOrderId: null,
      gatewayTxId: "tx_shared_bump",
      product: { id: "prod_main", title: "Main", productType: "DIGITAL", fileUrl: "https://example.com/main.pdf", vaultAssetKey: null },
    };
    const childRow = {
      id: "ord_child_guard",
      productId: "prod_bump",
      creatorId: "creator_1",
      buyerEmail: "buyer@example.com",
      amount: 15,
      currency: "SAR",
      status: "PENDING",
      parentOrderId: "ord_parent_guard",
      gatewayTxId: "tx_shared_bump",
      product: { id: "prod_bump", title: "Bump", productType: "DIGITAL", fileUrl: "https://example.com/bump.pdf", vaultAssetKey: null },
    };

    const findFirstSpy = vi.spyOn(prisma.digitalOrder, "findFirst").mockImplementationOnce((async (args: any) => {
      const rows = [childRow, parentRow];
      const filtered = args?.where && "parentOrderId" in args.where
        ? rows.filter((r) => r.parentOrderId === args.where.parentOrderId)
        : rows;
      return filtered[0] ?? null;
    }) as any);
    const findManySpy = vi.spyOn(prisma.digitalOrder, "findMany").mockImplementationOnce((async (args: any) => {
      return args?.where?.parentOrderId === parentRow.id ? [childRow] : [];
    }) as any);
    const txSpy = vi.spyOn(prisma, "$transaction").mockResolvedValueOnce({
      updated: childRow,
      totalGrossAmount: 15,
      capturedBumpsCount: 0,
      skippedDuplicate: true,
    } as any);

    try {
      await expect(
        captureDigitalOrderByGatewayTxId("tx_shared_bump", { paidAmount: 15, paidCurrency: "SAR" })
      ).rejects.toThrow("WEBHOOK_AMOUNT_UNDERPAID");

      expect(findFirstSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ parentOrderId: null }),
        })
      );
      expect(txSpy).not.toHaveBeenCalled();
    } finally {
      findFirstSpy.mockRestore();
      findManySpy.mockRestore();
      txSpy.mockRestore();
    }
  });
});
