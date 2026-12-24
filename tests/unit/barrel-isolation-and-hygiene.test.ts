import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    paymentGateway: { count: vi.fn() },
    subscriptionPlan: { count: vi.fn() },
    currencyConfig: { count: vi.fn(), findMany: vi.fn() },
    promotionCoupon: { count: vi.fn() },
    financialInvoice: { count: vi.fn(), groupBy: vi.fn(), aggregate: vi.fn() },
    link: { count: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
    linkClick: { count: vi.fn(), groupBy: vi.fn() },
    platform: { count: vi.fn(), findMany: vi.fn() },
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));

import { isPrivateOrLocalIp } from "@/features/webhooks/server/webhooks-url.validator";
import { buildMembershipRenewalEmail } from "@/features/courses/server/membership-renewal.service";
import { getFinancialOverview } from "@/features/admin/server/financials/overview.service";
import { getAdminPlatformAnalytics } from "@/features/admin/server/admin-links.service";
import * as subscriptionCheckoutHelper from "@/features/subscriptions/server/subscription-checkout.helper";

const ROOT = process.cwd();

describe("Barrel Client/Server Isolation & Security/Data Hygiene", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ensures root index.ts barrels never re-export server/, db, crypto, or node:* modules", () => {
    const barrelPaths = [
      "src/shared/index.ts",
      ...fs
        .readdirSync(path.join(ROOT, "src/features"))
        .map((dir) => path.join("src/features", dir, "index.ts"))
        .filter((rel) => fs.existsSync(path.join(ROOT, rel))),
    ];

    const forbiddenBarrelExports = [
      /["']\.\/db["']/,
      /["']\.\/lib\/crypto["']/,
      /["']\.\/server\//,
      /["']\.\/services\/admin\.service["']/,
      /["']\.\/services\/analytics\.service["']/,
      /["']\.\/services\/tracking\.service["']/,
      /["']\.\/services\/profile\.service["']/,
      /["']\.\/services\/gated-media\.service["']/,
      /["']\.\/services\/social-counter\.service["']/,
      /["']\.\/services\/dns-verification\.service["']/,
      /["']\.\/services\/webhook-lifecycle\.service["']/,
      /["']\.\/services\/live-exchange-rates\.service["']/,
      /["']\.\/services\/currency-detector\.service["']/,
      /["']\.\/validators\/webhooks\.validator["']/,
      /["']\.\/services\/webhook-signer\.service["']/,
      /["']\.\/services\/webhook-outbox\.service["']/,
    ];

    for (const relPath of barrelPaths) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      for (const pattern of forbiddenBarrelExports) {
        expect(content, `${relPath} leaked server module matching ${pattern}`).not.toMatch(pattern);
      }
    }

    const expectedServerBarrels = [
      "src/shared/server.ts",
      "src/features/admin/server.ts",
      "src/features/affiliate/server.ts",
      "src/features/ai/server.ts",
      "src/features/analytics/server.ts",
      "src/features/appearance/server.ts",
      "src/features/appointments/server.ts",
      "src/features/auth/server.ts",
      "src/features/bio/server.ts",
      "src/features/courses/server.ts",
      "src/features/crm/server.ts",
      "src/features/dashboard/server.ts",
      "src/features/domains/server.ts",
      "src/features/links/server.ts",
      "src/features/newsletter/server.ts",
      "src/features/nfc-card/server.ts",
      "src/features/notifications/server.ts",
      "src/features/orders/server.ts",
      "src/features/payments/server.ts",
      "src/features/products/server.ts",
      "src/features/scarcity/server.ts",
      "src/features/settings/server.ts",
      "src/features/social-commerce/server.ts",
      "src/features/subscriptions/server.ts",
      "src/features/webhooks/server.ts",
    ];

    for (const relPath of expectedServerBarrels) {
      expect(fs.existsSync(path.join(ROOT, relPath)), `Missing ${relPath}`).toBe(true);
    }
  });

  it("blocks expanded and non-canonical IPv6 private/loopback/mapped SSRF targets", () => {
    const blockedHosts = [
      "0:0:0:0:0:0:0:1",
      "0000:0000:0000:0000:0000:0000:0000:0001",
      "0000::1",
      "0:0:0:0:0:0:0:0",
      "0:0:0:0:0:ffff:127.0.0.1",
      "0000:0000:0000:0000:0000:ffff:7f00:0001",
      "::ffff:10.0.0.1",
      "::ffff:169.254.169.254",
      "fc00:0000:0000:0000:0000:0000:0000:0001",
      "fd12:3456:789a::1",
      "fe80:0000:0000:0000:0000:0000:0000:0001",
      "fe90::1",
      "febf::1",
      "ff02::1",
    ];
    for (const host of blockedHosts) {
      expect(isPrivateOrLocalIp(host), `Expected ${host} to be blocked`).toBe(true);
      expect(isPrivateOrLocalIp(`[${host}]`), `Expected [${host}] to be blocked`).toBe(true);
    }

    expect(isPrivateOrLocalIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateOrLocalIp("2001:4860:4860::8888")).toBe(false);
  });

  it("escapes HTML metacharacters in membership renewal email courseTitle", () => {
    const html = buildMembershipRenewalEmail('<img src=x onerror="alert(1)"> & Course', "2026-12-31");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Course");
  });

  it("generates UUID-based clientReferenceId without Math.random in checkout", () => {
    const helper = (
      subscriptionCheckoutHelper as unknown as {
        buildSubscriptionClientReferenceId?: (gatewayCode: string) => string;
      }
    ).buildSubscriptionClientReferenceId;

    expect(typeof helper).toBe("function");
    const ref = helper!("mada");
    expect(ref).toMatch(
      /^tx_mada_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );

    const checkoutSrc = fs.readFileSync(
      path.join(ROOT, "src/app/api/subscriptions/checkout/route.ts"),
      "utf8"
    );
    expect(checkoutSrc).not.toContain("Math.random()");
  });

  it("enforces pinned SSRF fetch and 48KB byte cap in ai-copilot extractOpenGraphMetadata", () => {
    const aiSrc = fs.readFileSync(path.join(ROOT, "src/features/ai/server/ai-copilot.service.ts"), "utf8");
    expect(aiSrc).not.toContain("await fetch(");
    expect(aiSrc).toContain("safePinnedWebhookGet");
    expect(aiSrc).toContain("48_000");

    const ssrfSrc = fs.readFileSync(
      path.join(ROOT, "src/features/webhooks/server/ssrf-fetch.service.ts"),
      "utf8"
    );
    expect(ssrfSrc).toContain("export async function safePinnedWebhookGet");
    expect(ssrfSrc).toContain("res.destroy()");
  });

  it("normalizes FinancialInvoice currencies to SAR in getFinancialOverview", async () => {
    mockPrisma.paymentGateway.count.mockResolvedValueOnce(3).mockResolvedValueOnce(2);
    mockPrisma.subscriptionPlan.count.mockResolvedValueOnce(4);
    mockPrisma.currencyConfig.count.mockResolvedValueOnce(2);
    mockPrisma.promotionCoupon.count.mockResolvedValueOnce(1);
    mockPrisma.financialInvoice.count.mockResolvedValueOnce(2);
    mockPrisma.currencyConfig.findMany.mockResolvedValueOnce([
      { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: true },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ]);
    mockPrisma.financialInvoice.groupBy.mockResolvedValueOnce([
      { currency: "SAR", _sum: { amountTotal: 100 } },
      { currency: "USD", _sum: { amountTotal: 10 } },
    ]);

    const overview = await getFinancialOverview();
    expect(overview.totalRevenue).toBe(137.5);
  });

  it("computes countryBreakdown percentages against total LinkClick count, not top-10 sum", async () => {
    mockPrisma.link.count.mockResolvedValueOnce(10);
    mockPrisma.linkClick.count.mockResolvedValueOnce(1000);
    mockPrisma.link.aggregate.mockResolvedValueOnce({ _sum: { clicksCount: 1000 } });
    mockPrisma.platform.count.mockResolvedValueOnce(5);
    mockPrisma.platform.findMany.mockResolvedValueOnce([]);
    mockPrisma.linkClick.groupBy
      .mockResolvedValueOnce([{ device: "MOBILE", _count: { _all: 1000 } }])
      .mockResolvedValueOnce([
        { country: "SA", _count: { _all: 300 } },
        { country: "AE", _count: { _all: 200 } },
      ]);
    mockPrisma.link.findMany.mockResolvedValueOnce([]);

    const analytics = await getAdminPlatformAnalytics();
    expect(analytics.countryBreakdown[0]).toEqual({ country: "SA", count: 300, percentage: 30 });
    expect(analytics.countryBreakdown[1]).toEqual({ country: "AE", count: 200, percentage: 20 });
  });
});
