import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { buildCreatorOrderReceipt } from "@/features/orders/server/order-receipt.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: {
      findFirst: vi.fn(),
    },
    profile: {
      findUnique: vi.fn(),
    },
  },
}));

describe("Phase 13 Task 3: Creator Store ZATCA Tax Receipt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates ZATCA Phase 1 TLV Base64 QR and 15% VAT breakdown when creator has vatNumber", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_1",
      creatorId: "cr_1",
      buyerEmail: "buyer@example.com",
      amount: 115,
      currency: "SAR",
      status: "PAID",
      discountAmount: 0,
      couponCode: null,
      createdAt: new Date("2026-11-29T12:00:00Z"),
      product: { title: "دليل التجارة" },
    } as any);

    vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({
      displayName: "متجر أحمد",
      vatNumber: "310123456700003",
    } as any);

    const receipt = await buildCreatorOrderReceipt("ord_1", "cr_1");

    expect(receipt.vatRate).toBe(0.15);
    expect(receipt.taxAmount).toBe(15);
    expect(receipt.subtotal).toBe(100);
    expect(receipt.totalWithVat).toBe(115);
    expect(typeof receipt.zatcaQr).toBe("string");
    expect(receipt.zatcaQr!.length).toBeGreaterThan(20);
  });

  it("returns 0% VAT and null zatcaQr when creator has no vatNumber configured", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_2",
      creatorId: "cr_2",
      buyerEmail: "buyer@example.com",
      amount: 50,
      currency: "SAR",
      status: "PAID",
      discountAmount: 0,
      couponCode: null,
      createdAt: new Date("2026-11-29T12:00:00Z"),
      product: { title: "ملف بسيط" },
    } as any);

    vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({
      displayName: "متجر سارة",
      vatNumber: null,
    } as any);

    const receipt = await buildCreatorOrderReceipt("ord_2", "cr_2");

    expect(receipt.vatRate).toBe(0);
    expect(receipt.taxAmount).toBe(0);
    expect(receipt.zatcaQr).toBeNull();
  });
});
