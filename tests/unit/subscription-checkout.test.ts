import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import * as checkoutRoute from "@/app/api/subscriptions/checkout/route";
import { resolveSubscriptionSubtotal } from "@/features/subscriptions/server/subscription-checkout.helper";
import { prisma } from "@/shared/db";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mockPrisma: any = {
    paymentGateway: { findFirst: vi.fn() },
    subscriptionPlan: { findUnique: vi.fn(), findFirst: vi.fn() },
    currencyConfig: { findUnique: vi.fn() },
    promotionCoupon: { findUnique: vi.fn(), updateMany: vi.fn() },
    financialInvoice: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    userSubscription: { upsert: vi.fn() },
    user: { update: vi.fn() },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma };
});

describe("Subscription Checkout Sandbox & LIFETIME Handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const mockSandboxDeps = (billingCycle: "MONTHLY" | "LIFETIME" = "MONTHLY") => {
    const invoiceStore = new Map<string, { id: string; status: string }>();
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "u_sb_1", email: "sb@example.com" } } as any);
    vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValue({
      id: "plan_pro",
      slug: "pro",
      nameAr: "احترافي",
      isActive: true,
      prices: [{ currency: "SAR", billingCycle, amount: 100, isActive: true }],
    } as any);
    vi.mocked(prisma.paymentGateway.findFirst).mockResolvedValue({
      id: "gw_mada",
      code: "mada",
      nameAr: "مدى",
      isEnabled: true,
      isTestMode: true,
      supportedCurrencies: ["SAR"],
    } as any);
    vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValue({ code: "SAR", exchangeRateToUSD: 3.75 } as any);
    vi.mocked(prisma.financialInvoice.create as any).mockImplementation(async ({ data }: any) => {
      const created = {
        id: "inv_sb_1",
        invoiceNumber: "INV-SB-1",
        amountTotal: 115,
        taxAmount: 15,
        currency: "SAR",
        status: data.status,
      };
      invoiceStore.set(created.id, created);
      return created;
    });
    vi.mocked(prisma.financialInvoice.updateMany as any).mockImplementation(async ({ where, data }: any) => {
      const row = invoiceStore.get(where.id);
      if (!row || (where.status?.not && row.status === where.status.not)) {
        return { count: 0 };
      }
      row.status = data.status;
      return { count: 1 };
    });
    vi.mocked(prisma.userSubscription.upsert).mockResolvedValue({ id: "sub_sb_1" } as any);
  };

  it("activates immediately in production when ALLOW_SANDBOX_CHECKOUT === 'true'", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_SANDBOX_CHECKOUT", "true");
    mockSandboxDeps("LIFETIME");

    const req = new NextRequest("http://localhost:3000/api/subscriptions/checkout", {
      method: "POST",
      body: JSON.stringify({ planId: "plan_pro", billingCycle: "LIFETIME", gatewayCode: "mada", currency: "SAR" }),
    });
    const res = await checkoutRoute.POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.activated).toBe(true);
    expect(prisma.financialInvoice.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "PENDING", billingCycle: "LIFETIME" }) })
    );
    expect(prisma.financialInvoice.updateMany).toHaveBeenCalledWith({
      where: { id: "inv_sb_1", status: { not: "PAID" } },
      data: expect.objectContaining({ status: "PAID", paidAt: expect.any(Date) }),
    });
    expect(prisma.userSubscription.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ billingCycle: "LIFETIME" }),
        create: expect.objectContaining({ billingCycle: "LIFETIME" }),
      })
    );
  });

  it("fails closed (402) in production when ALLOW_SANDBOX_CHECKOUT !== 'true'", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_SANDBOX_CHECKOUT", "false");
    mockSandboxDeps();

    const req = new NextRequest("http://localhost:3000/api/subscriptions/checkout", {
      method: "POST",
      body: JSON.stringify({ planId: "plan_pro", billingCycle: "MONTHLY", gatewayCode: "mada", currency: "SAR" }),
    });
    const res = await checkoutRoute.POST(req);

    expect(res.status).toBe(402);
    expect(prisma.financialInvoice.create).not.toHaveBeenCalled();
  });

  it("rejects unconfigured LIFETIME cycle in resolveSubscriptionSubtotal (both missing and inactive rows)", async () => {
    await expect(
      resolveSubscriptionSubtotal({
        planSlug: "pro",
        prices: [{ currency: "SAR", billingCycle: "MONTHLY", amount: 50, isActive: true }],
        cycle: "LIFETIME",
        currency: "SAR",
        usdToTarget: 3.75,
      })
    ).rejects.toThrow("خطة الدفع مدى الحياة غير متاحة لهذه الباقة");

    await expect(
      resolveSubscriptionSubtotal({
        planSlug: "pro",
        prices: [{ currency: "SAR", billingCycle: "LIFETIME", amount: 500, isActive: false }],
        cycle: "LIFETIME",
        currency: "SAR",
        usdToTarget: 3.75,
      })
    ).rejects.toThrow("خطة الدفع مدى الحياة غير متاحة لهذه الباقة");
  });

  it("returns HTTP 400 when POST /api/subscriptions/checkout requests LIFETIME without an active LIFETIME price", async () => {
    mockSandboxDeps("MONTHLY");

    const req = new NextRequest("http://localhost:3000/api/subscriptions/checkout", {
      method: "POST",
      body: JSON.stringify({ planId: "plan_pro", billingCycle: "LIFETIME", gatewayCode: "mada", currency: "SAR" }),
    });
    const res = await checkoutRoute.POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json).toEqual({
      success: false,
      error: "خطة الدفع مدى الحياة غير متاحة لهذه الباقة",
    });
    expect(prisma.financialInvoice.create).not.toHaveBeenCalled();
  });
});
