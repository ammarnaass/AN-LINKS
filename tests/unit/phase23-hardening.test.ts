import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import dns from "node:dns";
import { NextRequest } from "next/server";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    consultationService: { findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn() },
    payoutRequest: { findUnique: vi.fn() },
    link: { findUnique: vi.fn() },
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/appointments/server/services.service", async (orig) => {
  const actual = await orig<typeof import("@/features/appointments/server/services.service")>();
  return {
    ...actual,
    getCreatorAppointmentQuota: vi.fn().mockResolvedValue({ allowPaidServices: true }),
  };
});
vi.mock("@/shared/lib/rate-limiter", async (orig) => {
  const actual = await orig<typeof import("@/shared/lib/rate-limiter")>();
  return {
    ...actual,
    enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
  };
});

import { checkDnsRecords } from "@/features/domains/server/dns-verification.service";
import { dispatchInstantSariePayout } from "@/features/settings/server/instant-payout.service";
import { processAutomatedPayout } from "@/features/settings/server/payout-gateway.service";
import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { POST as bookAppointmentPost } from "@/app/api/bio/[username]/appointments/book/route";
import { GET as redirectGoGet } from "@/app/go/[id]/route";
import * as appointmentsFeature from "@/features/appointments/server/services.service";

describe("Phase 23 Hardening Regression Suite", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    vi.mocked(appointmentsFeature.getCreatorAppointmentQuota).mockResolvedValue({
      allowPaidServices: true,
    } as never);
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("blocks simulated SARIE instant payouts in production unless explicitly enabled", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.ENABLE_SANDBOX_SARIE_WIRE;

    await expect(dispatchInstantSariePayout("payout_1")).rejects.toThrow("SARIE");
    expect(mockPrisma.payoutRequest.findUnique).not.toHaveBeenCalled();

    const autoRes = await processAutomatedPayout(
      { id: "payout_1", userId: "u_1", amount: 250, currency: "SAR", payoutRail: "SARIE_INSTANT" },
      { iban: "SA0380000000608010167519", beneficiaryName: "Creator" }
    );
    expect(autoRes.success).toBe(false);
    expect(autoRes.status).toBe("FAILED");
  });

  it("requires exact normalized CNAME hostname instead of substring match", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    vi.spyOn(dns.promises, "resolveTxt").mockRejectedValue(new Error("NO_TXT"));
    const resolveCname = vi.spyOn(dns.promises, "resolveCname");

    resolveCname.mockResolvedValueOnce(["cname.anlinks.dev.attacker.com"]);
    const bad = await checkDnsRecords("custom.example.org", "tok_123");
    expect(bad.verified).toBe(false);

    resolveCname.mockResolvedValueOnce(["cname.anlinks.dev."]);
    const good = await checkDnsRecords("custom.example.org", "tok_123");
    expect(good.verified).toBe(true);
    expect(good.method).toBe("CNAME");
  });

  it("rejects test-mode payment gateways in production bio store checkout", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.ALLOW_SANDBOX_CHECKOUT;

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "creator_1",
      username: "ammar",
      isSuspended: false,
      profile: { isPublished: true, whatsappAlertsEnabled: false },
    });
    mockPrisma.digitalProduct.findFirst.mockResolvedValue({
      id: "prod_1",
      creatorId: "creator_1",
      title: "Guide",
      price: 50,
      currency: "SAR",
      productType: "PDF",
      isActive: true,
      stockLimit: null,
      salesCount: 0,
    });
    mockPrisma.paymentGateway.findFirst.mockResolvedValue({
      code: "mada",
      isEnabled: true,
      isTestMode: true,
      feePercentage: 0,
      feeFixed: 0,
    });

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/checkout", {
      method: "POST",
      body: JSON.stringify({
        productId: "prod_1",
        buyerEmail: "buyer@example.com",
        gatewayCode: "mada",
      }),
    });

    const res = await bioCheckoutPost(req, { params: Promise.resolve({ username: "ammar" }) });
    expect(res.status).toBe(402);
  });

  it("rejects test-mode payment gateways in production appointment booking", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.ALLOW_SANDBOX_CHECKOUT;

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "creator_1",
      username: "ammar",
      email: "c@example.com",
      isSuspended: false,
      profile: { displayName: "Ammar", isPublished: true, timezone: "Asia/Riyadh", whatsappAlertsEnabled: false },
    });
    mockPrisma.consultationService.findFirst.mockResolvedValue({
      id: "srv_1",
      creatorId: "creator_1",
      title: "Consult",
      price: 100,
      currency: "SAR",
      isActive: true,
    });
    mockPrisma.paymentGateway.findFirst.mockResolvedValue({
      code: "mada",
      isEnabled: true,
      isTestMode: true,
      feePercentage: 0,
      feeFixed: 0,
    });

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/appointments/book", {
      method: "POST",
      body: JSON.stringify({
        serviceId: "srv_1",
        clientName: "Ali",
        clientEmail: "ali@example.com",
        gatewayCode: "mada",
        startTime: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    });

    const res = await bookAppointmentPost(req, { params: Promise.resolve({ username: "ammar" }) });
    const data = await res.json();
    expect(`${res.status}:${data.error}`).toBe("402:بوابات الدفع الاختبارية غير مسموح بها لحجز المواعيد في بيئة الإنتاج");
  });

  it("rejects wrong PIN on /go/[id] and keeps 302 redirect active when platform.isEnabled is false", async () => {
    mockPrisma.link.findUnique.mockResolvedValue({
      id: "lnk_1",
      url: "https://example.com",
      isActive: true,
      isArchived: false,
      pinCode: "1234",
      scheduleStart: null,
      scheduleEnd: null,
      user: { isSuspended: false, profile: { isPublished: true } },
      platform: { isEnabled: false },
    });

    const badReq = new NextRequest("http://localhost:3000/go/lnk_1?pin=9999");
    const badRes = await redirectGoGet(badReq, { params: Promise.resolve({ id: "lnk_1" }) });
    expect(badRes.status).toBe(403);

    const okReq = new NextRequest("http://localhost:3000/go/lnk_1?pin=1234");
    const okRes = await redirectGoGet(okReq, { params: Promise.resolve({ id: "lnk_1" }) });
    expect(okRes.status).toBe(302);
    expect(okRes.headers.get("location")).toContain("https://example.com");
  });
});
