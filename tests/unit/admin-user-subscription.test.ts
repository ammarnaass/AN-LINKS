import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/shared/db";
import { requireAdminSession } from "@/features/admin/server";
import { upsertAdminPlan, PlanMutationError } from "@/features/admin/server/financials/plans.service";
import * as subRoute from "@/app/api/admin/users/[id]/subscription/route";

vi.mock("next-auth", () => ({
  default: vi.fn(),
  getServerSession: vi.fn(),
}));

vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn(() => null),
}));

vi.mock("@/shared/lib/session-revocation.server", () => ({
  markUserAuthStateInEdge: vi.fn().mockResolvedValue(undefined),
}));

describe("Admin Plan Validation & User Subscription Endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdminSession).mockResolvedValue({
      authorized: true,
      user: { id: "admin_1", email: "admin@anlinks.dev", role: "ADMIN" },
    } as any);
  });

  it("rejects zero-amount prices on paid plans (pro/business) to block FX bypass", async () => {
    await expect(
      upsertAdminPlan(
        {
          slug: "pro",
          nameAr: "باقة المحترفين",
          nameEn: "Pro",
          prices: [{ currency: "SAR", billingCycle: "MONTHLY", amount: 0, isActive: true }],
        },
        "admin_1"
      )
    ).rejects.toThrow(PlanMutationError);
  });

  it("returns 400 when GRANT payload omits required audit reason", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/users/u_1/subscription", {
      method: "POST",
      body: JSON.stringify({ action: "GRANT", planSlug: "pro", billingCycle: "MONTHLY", reason: "  " }),
    });
    const res = await subRoute.POST(req, { params: Promise.resolve({ id: "u_1" }) });
    expect(res.status).toBe(400);
  });

  it("does not mint $0 FinancialInvoice during ADMIN_GRANT and logs audit inside transaction", async () => {
    const now = new Date();
    const txMock = {
      user: {
        findUnique: vi.fn()
          .mockResolvedValueOnce({ id: "u_target", username: "jalal", isDeleted: false })
          .mockResolvedValueOnce({ role: "USER" }),
        update: vi.fn().mockResolvedValue({ id: "u_target", role: "PRO" }),
      },
      subscriptionPlan: {
        findUnique: vi.fn().mockResolvedValue({ id: "plan_pro", slug: "pro" }),
      },
      adminSubscriptionGrant: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn(),
        create: vi.fn().mockResolvedValue({ id: "grant_1", billingCycle: "YEARLY" }),
        findFirst: vi.fn().mockResolvedValue({ id: "grant_1" }),
      },
      userSubscription: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      financialInvoice: { create: vi.fn() },
      financialAuditLog: { create: vi.fn().mockResolvedValue({ id: "audit_1" }) },
    };

    const origTx = prisma.$transaction;
    (prisma as any).$transaction = vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock));
    (prisma as any).userSubscription.findUnique = vi.fn().mockResolvedValue(null);
    (prisma as any).adminSubscriptionGrant = {
      findFirst: vi.fn().mockResolvedValue({
        id: "grant_1",
        status: "ACTIVE",
        billingCycle: "YEARLY",
        expiresAt: new Date(now.getTime() + 365 * 86_400_000),
        reason: "Launch partner",
        plan: { id: "plan_pro", slug: "pro", nameAr: "باقة المحترفين", nameEn: "Pro", sortOrder: 2 },
      }),
    };
    (prisma as any).subscriptionPlan.findFirst = vi.fn().mockResolvedValue({ id: "p_free", nameAr: "المجانية", nameEn: "Free" });

    try {
      const req = new NextRequest("http://localhost:3000/api/admin/users/u_target/subscription", {
        method: "POST",
        body: JSON.stringify({
          action: "GRANT",
          planSlug: "pro",
          billingCycle: "YEARLY",
          reason: "Launch partner",
        }),
      });
      const res = await subRoute.POST(req, { params: Promise.resolve({ id: "u_target" }) });
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.data.effectiveSource).toBe("ADMIN_GRANT");
      expect(json.data.planSlug).toBe("pro");
      expect(txMock.financialInvoice.create).not.toHaveBeenCalled();
      expect(txMock.financialAuditLog.create).toHaveBeenCalled();
      expect(txMock.user.update).toHaveBeenCalledWith({ where: { id: "u_target" }, data: { role: "PRO" } });
    } finally {
      (prisma as any).$transaction = origTx;
    }
  });
});
