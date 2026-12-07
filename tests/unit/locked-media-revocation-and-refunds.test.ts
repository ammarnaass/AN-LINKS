import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockFetch } = vi.hoisted(() => ({
  mockPrisma: {
    digitalProduct: { findUnique: vi.fn(), updateMany: vi.fn() },
    digitalOrder: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    courseEnrollment: { updateMany: vi.fn() },
    affiliateConversion: { findMany: vi.fn() },
    paymentGateway: { findUnique: vi.fn() },
    financialAuditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
  mockFetch: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("next-auth", () => ({
  getServerSession: vi.fn().mockResolvedValue({ user: { id: "creator_1", role: "USER" } }),
}));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));

import { createEntitlementToken, resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import { POST as unlockMediaPost } from "@/app/api/bio/unlock-media/route";
import { POST as orderRefundPost } from "@/app/api/orders/[id]/refund/route";

describe("Plan 6 Task 2: LOCKED_MEDIA Refund Revocation & Manual-Only PSP Guidance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  it("blocks LOCKED_MEDIA token unlock with 403 when the underlying order was REFUNDED", async () => {
    const secret = resolveMediaEntitlementSecret();
    const token = createEntitlementToken("prod_locked_1", "buyer@example.com", secret, 720);

    mockPrisma.digitalProduct.findUnique.mockResolvedValueOnce({
      id: "prod_locked_1",
      title: "Secret Guide",
      fileUrl: "https://cdn.example.com/secret.pdf",
      vaultAssetKey: null,
      productType: "LOCKED_MEDIA",
      price: 50,
      currency: "SAR",
    });
    // Order was refunded -> active non-refunded order query returns null
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(null);

    const res = await unlockMediaPost(
      new NextRequest("http://localhost/api/bio/unlock-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "prod_locked_1", token }),
      })
    );
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.success).toBe(false);
    expect(data.error).toBe("ORDER_REFUNDED_OR_INACTIVE");
    expect(data.mediaUrl).toBeUndefined();
  });

  it("allows LOCKED_MEDIA token unlock with 200 when an active PAID direct or bundle order exists", async () => {
    const secret = resolveMediaEntitlementSecret();
    const token = createEntitlementToken("prod_locked_2", "buyer@example.com", secret, 720);

    mockPrisma.digitalProduct.findUnique.mockResolvedValueOnce({
      id: "prod_locked_2",
      title: "VIP Video",
      fileUrl: "https://cdn.example.com/vip.mp4",
      vaultAssetKey: null,
      productType: "LOCKED_MEDIA",
      price: 50,
      currency: "SAR",
    });
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce({ id: "ord_active_bundle" });

    const res = await unlockMediaPost(
      new NextRequest("http://localhost/api/bio/unlock-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "prod_locked_2", token }),
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.unlocked).toBe(true);
    expect(data.mediaUrl).toBe("https://cdn.example.com/vip.mp4");
  });

  it("returns explicit 400 manual-refund guidance on PayPal/Fawry orders without mutating status", async () => {
    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce({
      id: "ord_pp_1",
      creatorId: "creator_1",
      productId: "p1",
      amount: 100,
      currency: "USD",
      status: "PAID",
      isSandbox: false,
      gatewayCode: "paypal",
      gatewayTxId: "pp_tx_1",
      clientReferenceId: "ref_pp_1",
      creatorNetAmount: 90,
      buyerEmail: "b@example.com",
    });
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);
    mockPrisma.digitalOrder.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      secretKeyEncrypted: "pp_secret",
    });

    const res = await orderRefundPost(
      new NextRequest("http://localhost/api/orders/ord_pp_1/refund", {
        method: "POST",
        headers: { origin: "http://localhost", "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Customer ask" }),
      }),
      { params: Promise.resolve({ id: "ord_pp_1" }) }
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error).toContain("يدوياً");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });
});
