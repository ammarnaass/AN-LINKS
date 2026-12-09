import { describe, it, expect, vi, beforeEach } from "vitest";
import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";
import { NextRequest } from "next/server";
import { GET as getCreatorOrders } from "@/app/api/orders/route";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/features/auth/server/auth.options", () => ({
  authOptions: {},
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: {
      findMany: vi.fn(),
    },
  },
}));

describe("Task 4: Creator Digital Orders API (/api/orders)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated access with 401", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    const res = await getCreatorOrders(new NextRequest("http://localhost:3000/api/orders"));
    expect(res.status).toBe(401);
  });

  it("returns creator digital orders with revenue, net profit, and AOV metrics", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "creator_1" },
    } as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      {
        id: "ord_1",
        productId: "p1",
        buyerEmail: "buyer1@example.com",
        amount: 150,
        currency: "SAR",
        status: "PAID",
        gatewayCode: "mada",
        isSandbox: false,
        creatorNetAmount: 145,
        isOrderBump: false,
        affiliateCode: "ALI20",
        createdAt: new Date("2026-11-28T10:00:00Z"),
        product: { title: "دليل النجاح", productType: "DIGITAL" },
      },
      {
        id: "ord_2",
        productId: "p2",
        buyerEmail: "buyer1@example.com",
        amount: 50,
        currency: "SAR",
        status: "PAID",
        gatewayCode: "mada",
        isSandbox: false,
        creatorNetAmount: 48,
        isOrderBump: true,
        affiliateCode: null,
        createdAt: new Date("2026-11-28T10:00:00Z"),
        product: { title: "قوالب إضافية", productType: "DIGITAL" },
      },
      {
        id: "ord_3_sandbox",
        productId: "p1",
        buyerEmail: "test@example.com",
        amount: 150,
        currency: "SAR",
        status: "PAID",
        gatewayCode: "mada",
        isSandbox: true,
        creatorNetAmount: 0,
        isOrderBump: false,
        affiliateCode: null,
        createdAt: new Date("2026-11-28T09:00:00Z"),
        product: { title: "دليل النجاح", productType: "DIGITAL" },
      },
    ] as any);

    const res = await getCreatorOrders(new NextRequest("http://localhost:3000/api/orders"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.orders).toHaveLength(3);
    expect(json.stats.paidLiveOrders).toBe(2);
    expect(json.stats.grossRevenue).toBe(200);
    expect(json.stats.netRevenue).toBe(193);
    expect(json.stats.averageOrderValue).toBe(100);
  });
});
