import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateCreatorCoupon } from "@/features/products/server/creator-coupon.service";
import {
  generateZatcaPhase1TlvBase64,
  computeVatBreakdown,
} from "@/features/payments/services/zatca-tlv.service";
import {
  createSignedDownloadToken,
  verifySignedDownloadToken,
} from "@/features/products/server/digital-vault.service";
import { createVerifiedProductReview } from "@/features/products/server/product-reviews.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { prisma } from "@/shared/db";

// Mock prisma for isolated, resilient unit/integration testing
vi.mock("@/shared/db", () => ({
  prisma: {
    creatorCoupon: {
      findUnique: vi.fn(),
    },
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    productReview: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/features/products/server/checkout-fulfillment.service", () => ({
  runPaidOrderSideEffects: vi.fn().mockResolvedValue({
    coursePortalUrl: null,
    bundleDeliverables: [],
  }),
}));

describe("Phase 14: Comprehensive E2E Commerce Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("completes full commerce cycle: coupon -> tax/zatca -> digital vault -> verified review", async () => {
    // 1. Coupon Discount Calculation
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValue({
      id: "coup-1",
      creatorId: "creator-100",
      code: "VIP25",
      discountType: "PERCENT",
      discountValue: 25,
      productId: null,
      maxUses: 100,
      usedCount: 5,
      expiresAt: new Date(Date.now() + 86400000),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    const couponResult = await validateCreatorCoupon({
      creatorId: "creator-100",
      productId: "prod-200",
      code: "VIP25",
      originalAmount: 200,
    });

    expect(couponResult.valid).toBe(true);
    expect(couponResult.discountAmount).toBe(50);
    expect(couponResult.finalAmount).toBe(150);

    // 2. Tax & ZATCA TLV Generation
    const vatCalc = computeVatBreakdown({
      netSubtotal: couponResult.finalAmount,
      currency: "SAR",
      vatRateOverride: 0.15,
    });

    expect(vatCalc.subtotal).toBe(150);
    expect(vatCalc.taxAmount).toBe(22.5);
    expect(vatCalc.amountTotal).toBe(172.5);

    // Generate compliant ZATCA Phase 1 TLV string
    const zatcaQr = generateZatcaPhase1TlvBase64({
      sellerName: "Ammar Creator Store",
      vatNumber: "310123456700003",
      timestampIso: "2026-11-29T16:00:00Z",
      totalWithVat: vatCalc.amountTotal,
      vatAmount: vatCalc.taxAmount,
    });

    expect(zatcaQr).toBeTruthy();

    // Verify ZATCA TLV Decodability
    const tlvBuffer = Buffer.from(zatcaQr, "base64");
    expect(tlvBuffer[0]).toBe(1); // Tag 1 (Seller Name)
    expect(tlvBuffer.toString("utf8")).toContain("Ammar Creator Store");
    expect(tlvBuffer.toString("utf8")).toContain("310123456700003");

    // 3. Digital Asset Delivery via Signed Digital Vault
    const buyerEmail = "buyer@anlinks.sa";
    const signedToken = createSignedDownloadToken({
      productId: "prod-200",
      buyerEmail,
      ttlSeconds: 3600,
    });

    expect(signedToken).toContain(".");
    const tokenVerification = verifySignedDownloadToken(signedToken, "prod-200");
    expect(tokenVerification.valid).toBe(true);
    expect(tokenVerification.productId).toBe("prod-200");
    expect(tokenVerification.buyerEmail).toBe(buyerEmail);

    // Security check: Tampered token must fail
    const tamperedToken = `${signedToken.slice(0, -4)}abcd`;
    const tamperedVerification = verifySignedDownloadToken(tamperedToken, "prod-200");
    expect(tamperedVerification.valid).toBe(false);

    // 4. Post-Purchase Verified Buyer Review
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValue({
      id: "ord-999",
      productId: "prod-200",
      creatorId: "creator-100",
      buyerEmail,
      status: "PAID",
    } as any);

    vi.mocked(prisma.productReview.upsert).mockResolvedValue({
      id: "rev-1",
      productId: "prod-200",
      creatorId: "creator-100",
      orderId: "ord-999",
      buyerEmail,
      buyerName: "عمار المشتري",
      rating: 5,
      comment: "المنتج الرقمي متميز جداً والتحميل فوري وسلس!",
      isVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    const review = await createVerifiedProductReview({
      productId: "prod-200",
      creatorId: "creator-100",
      buyerEmail,
      buyerName: "عمار المشتري",
      rating: 5,
      comment: "المنتج الرقمي متميز جداً والتحميل فوري وسلس!",
    });

    expect(review.isVerified).toBe(true);
    expect(review.rating).toBe(5);
    expect(prisma.digitalOrder.findFirst).toHaveBeenCalledWith({
      where: {
        productId: "prod-200",
        creatorId: "creator-100",
        buyerEmail,
        status: { in: ["PAID", "DELIVERED", "COMPLETED"] },
      },
      select: { id: true },
    });
  });

  it("blocks review submission when buyer has no verified paid order", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValue(null);

    await expect(
      createVerifiedProductReview({
        productId: "prod-200",
        creatorId: "creator-100",
        buyerEmail: "unverified@example.com",
        buyerName: "زائر عادي",
        rating: 1,
        comment: "محاولة تقييم بدون شراء",
      })
    ).rejects.toThrow("التقييم متاح فقط لمن أتم عملية شراء مدفوعة لهذا المنتج");
  });

  it("rejects underpaid capture when parent ($50) + pending child bump ($20) receives paidAmount: 50", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord-parent-50", productId: "prod-parent", creatorId: "creator-1",
      buyerEmail: "buyer@anlinks.sa", amount: 50, currency: "SAR", status: "PENDING",
      gatewayCode: "moyasar", isSandbox: false,
      product: { id: "prod-parent", title: "المنتج الرئيسي", productType: "DIGITAL", bundleProductIds: [], fileUrl: "https://cdn.anlinks.sa/main.pdf", vaultAssetKey: null },
    } as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      { id: "ord-bump-20", amount: 20, status: "PENDING" },
    ] as any);

    await expect(
      captureDigitalOrderByGatewayTxId("tx-underpaid-bump", { paidAmount: 50, paidCurrency: "SAR" })
    ).rejects.toThrow("WEBHOOK_AMOUNT_UNDERPAID");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("passes bundleProductIds and hasOrderBump: true to runPaidOrderSideEffects on BUNDLE + child bump capture", async () => {
    const parentBundleOrder = {
      id: "ord-bundle-1", productId: "prod-bundle-1", creatorId: "creator-1",
      buyerEmail: "buyer@anlinks.sa", buyerPhone: null, amount: 120, currency: "SAR",
      status: "PENDING", gatewayCode: "moyasar", isSandbox: false, creatorNetAmount: 114,
      affiliateCode: null, createdAt: new Date("2026-12-01T10:00:00Z"),
      product: { id: "prod-bundle-1", title: "باقة النخبة", productType: "BUNDLE", bundleProductIds: ["sub-prod-1", "sub-prod-2"], fileUrl: null, vaultAssetKey: null },
    };
    const childBumpOrder = {
      id: "ord-bump-30", productId: "prod-bump-1", creatorId: "creator-1",
      buyerEmail: "buyer@anlinks.sa", amount: 30, currency: "SAR", status: "PENDING",
      isSandbox: false, creatorNetAmount: 28.5,
      product: { id: "prod-bump-1", title: "ملحق إضافي", productType: "DIGITAL", fileUrl: "https://cdn.anlinks.sa/bonus.pdf", vaultAssetKey: null },
    };

    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(parentBundleOrder as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([childBumpOrder] as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) =>
      fn({
        digitalOrder: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          update: vi.fn().mockResolvedValue({ ...parentBundleOrder, status: "PAID" }),
          findMany: vi.fn().mockResolvedValue([childBumpOrder]),
        },
        digitalProduct: { update: vi.fn().mockResolvedValue({}) },
        creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
      })
    );

    const result = await captureDigitalOrderByGatewayTxId("tx-bundle-bump", { paidAmount: 150, paidCurrency: "SAR" });
    expect(result?.alreadyPaid).toBe(false);
    expect(runPaidOrderSideEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ord-bundle-1",
        productType: "BUNDLE",
        bundleProductIds: ["sub-prod-1", "sub-prod-2"],
        hasOrderBump: true,
        amount: 150,
      })
    );
  });
});
