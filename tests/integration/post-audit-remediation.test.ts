import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import crypto from "crypto";
import { validateGccBankIban } from "@/features/settings/validators/gcc-iban.validator";
import { computeVatBreakdown, generateZatcaPhase1TlvBase64 } from "@/features/payments/server/zatca-tlv.service";
import { verifyGatewayWebhookSignature } from "@/features/payments/server/psp-adapters.service";
import { signOAuth2faProof, verifyOAuth2faProof } from "@/features/auth/server/oauth-2fa.service";
import { resolveDailyAiLimit } from "@/features/ai/server/ai-copilot.service";
import { BioLinksDeck } from "@/features/bio/components/BioLinksDeck";
import { PATCH as adminPayoutPatch } from "@/app/api/admin/payouts/route";
import { GET as platformUnsubscribeGet } from "@/app/api/newsletter/unsubscribe/route";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";
import { prisma } from "@/shared/db";
import { getServerSession } from "next-auth";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

describe("Post-Audit Market, Security & Financial Remediation Suite", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it("validates GCC IBANs across AE/BH/OM and rejects invalid checksums", () => {
    const validAe = validateGccBankIban("AE070331234567890123456");
    expect(validAe.valid).toBe(true);
    expect(validAe.countryCode).toBe("AE");

    const invalidCheck = validateGccBankIban("AE990331234567890123456");
    expect(invalidCheck.valid).toBe(false);

    const unsupported = validateGccBankIban("DE89370400440532013000");
    expect(unsupported.valid).toBe(false);
  });

  it("generates compliant ZATCA Phase 1 Base64 TLV QR when VAT number is configured", () => {
    process.env.ZATCA_VAT_NUMBER = "310999888700003";
    process.env.ZATCA_SELLER_NAME = "AN LINKS LLC";

    const vat = computeVatBreakdown({ netSubtotal: 100, currency: "SAR", timestamp: new Date("2026-11-27T12:00:00Z") });
    expect(vat.vatRate).toBe(0.15);
    expect(vat.taxAmount).toBe(15);
    expect(vat.amountTotal).toBe(115);
    expect(vat.zatcaQr).toBeTruthy();

    const decoded = Buffer.from(vat.zatcaQr!, "base64").toString("utf8");
    expect(decoded).toContain("AN LINKS LLC");
    expect(decoded).toContain("310999888700003");
    expect(decoded).toContain("115.00");

    const directQr = generateZatcaPhase1TlvBase64({
      sellerName: "Test",
      vatNumber: "300000000000003",
      timestampIso: "2026-11-27T00:00:00.000Z",
      totalWithVat: 57.5,
      vatAmount: 7.5,
    });
    expect(Buffer.from(directQr, "base64").length).toBeGreaterThan(20);
  });

  it("verifies encrypted Stripe webhook signatures with replay timestamp tolerance", () => {
    const secret = "whsec_real_stripe_test_key";
    const body = JSON.stringify({ type: "checkout.session.completed", id: "cs_123" });
    const nowTs = Math.floor(Date.now() / 1000);
    const sigNow = crypto.createHmac("sha256", secret).update(`${nowTs}.${body}`).digest("hex");

    expect(
      verifyGatewayWebhookSignature({
        gatewayCode: "stripe",
        secret,
        rawBody: body,
        headerSig: `t=${nowTs},v1=${sigNow}`,
      })
    ).toBe(true);

    const staleTs = nowTs - 600;
    const sigStale = crypto.createHmac("sha256", secret).update(`${staleTs}.${body}`).digest("hex");
    expect(
      verifyGatewayWebhookSignature({
        gatewayCode: "stripe",
        secret,
        rawBody: body,
        headerSig: `t=${staleTs},v1=${sigStale}`,
      })
    ).toBe(false);
  });

  it("creates and verifies unforgeable OAuth 2FA session proofs", () => {
    process.env.NEXTAUTH_SECRET = "test_secret_for_oauth_2fa_hmac";
    const proof = signOAuth2faProof("user_42", "sess_tok_99");
    expect(verifyOAuth2faProof(proof, "user_42", "sess_tok_99")).toBe(true);
    expect(verifyOAuth2faProof(proof, "user_42", "different_session")).toBe(false);
    expect(verifyOAuth2faProof(proof, "other_user", "sess_tok_99")).toBe(false);
  });

  it("settles only FIFO affiliate rows up to payout amount on partial withdrawal", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "admin_1", username: "admin_1", role: "ADMIN", sessionToken: "admin_sess_1" },
    } as never);

    const findSessionSpy = vi.spyOn(prisma.userSession, "findUnique").mockResolvedValueOnce({
      isActive: true,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    const touchSessionSpy = vi.spyOn(prisma.userSession, "updateMany").mockResolvedValueOnce({
      count: 1,
    } as never);

    const findPayoutSpy = vi.spyOn(prisma.payoutRequest, "findUnique").mockResolvedValueOnce({
      id: "pay_req_1",
      userId: "creator_aff_1",
      amount: 50,
      currency: "SAR",
      status: "PENDING",
      transferReference: null,
      processedAt: null,
    } as never);

    const updateManySpy = vi.fn().mockResolvedValue({ count: 1 });
    const txSpy = vi.spyOn(prisma, "$transaction").mockImplementationOnce(async (cb: any) =>
      cb({
        payoutRequest: { update: vi.fn().mockResolvedValue({ id: "pay_req_1", status: "TRANSFERRED", transferReference: "SARIE-1" }) },
        affiliateCommissionLog: {
          findMany: vi.fn().mockResolvedValue([
            { id: "comm_a", commissionAmount: 50 },
            { id: "comm_b", commissionAmount: 150 },
          ]),
          updateMany: updateManySpy,
        },
        financialAuditLog: { create: vi.fn().mockResolvedValue({}) },
      })
    );

    const digitalOrdersSpy = vi.spyOn(prisma.digitalOrder, "findMany").mockResolvedValueOnce([] as never);
    const bookingsSpy = vi.spyOn(prisma.appointmentBooking, "findMany").mockResolvedValueOnce([] as never);
    const activeSubSpy = vi.spyOn(prisma.userSubscription, "findFirst").mockResolvedValueOnce(null as never);
    const payoutsListSpy = vi.spyOn(prisma.payoutRequest, "findMany").mockResolvedValueOnce([] as never);
    const affCommSpy = vi
      .spyOn(prisma.affiliateCommissionLog, "findMany")
      .mockResolvedValueOnce([{ commissionAmount: 200, currency: "SAR" }] as never);
    const ledgerSpy = vi.spyOn(prisma.creatorLedgerEntry, "findMany").mockResolvedValueOnce([] as never);
    const currencySpy = vi.spyOn(prisma.currencyConfig, "findMany").mockResolvedValueOnce([] as never);

    const res = await adminPayoutPatch(
      new NextRequest("http://localhost/api/admin/payouts", {
        method: "PATCH",
        body: JSON.stringify({ payoutId: "pay_req_1", action: "TRANSFERRED" }),
      })
    );
    findSessionSpy.mockRestore();
    touchSessionSpy.mockRestore();
    findPayoutSpy.mockRestore();
    txSpy.mockRestore();
    digitalOrdersSpy.mockRestore();
    bookingsSpy.mockRestore();
    activeSubSpy.mockRestore();
    payoutsListSpy.mockRestore();
    affCommSpy.mockRestore();
    ledgerSpy.mockRestore();
    currencySpy.mockRestore();

    expect(res.status).toBe(200);
    expect(updateManySpy).toHaveBeenCalledWith({
      where: { id: { in: ["comm_a"] } },
      data: expect.objectContaining({ status: "PAID" }),
    });
  });

  it("enforces daily AI quotas per subscription tier and renders 2D Bento Grid layout", () => {
    expect(resolveDailyAiLimit("free", "USER")).toBe(0);
    expect(resolveDailyAiLimit("creator", "USER")).toBe(30);
    expect(resolveDailyAiLimit("pro", "USER")).toBe(100);
    expect(resolveDailyAiLimit("agency", "USER")).toBe(500);
    expect(resolveDailyAiLimit("free", "ADMIN")).toBe(10000);

    const bentoHtml = renderToStaticMarkup(
      React.createElement(BioLinksDeck, {
        links: [
          { id: "l1", title: "My Store", url: "https://shop.example.com", isActive: true, position: 0, bentoSpan: "2x2" },
          { id: "l2", title: "X Profile", url: "https://x.com/test", isActive: true, position: 1, bentoSpan: "1x1" },
        ],
        profile: { displayName: "Tester", layoutMode: "BENTO_2D" },
        buttonClass: "bg-surface",
        isPreview: false,
      })
    );
    expect(bentoHtml).toContain('data-layout-mode="BENTO_2D"');
    expect(bentoHtml).toContain("sm:col-span-4 row-span-2");
  });

  it("rejects tampered platform newsletter unsubscribe requests cleanly", async () => {
    const badRes = await platformUnsubscribeGet(
      new NextRequest("http://localhost/api/newsletter/unsubscribe?email=user@example.com&sig=tampered")
    );
    expect(badRes.status).toBe(400);

    const sig = createUnsubscribeSignature("platform", "sub_test@example.com");
    const updateSpy = vi.spyOn(prisma.creatorSubscriber, "updateMany").mockResolvedValueOnce({ count: 1 } as never);
    const okRes = await platformUnsubscribeGet(
      new NextRequest(`http://localhost/api/newsletter/unsubscribe?email=sub_test@example.com&sig=${encodeURIComponent(sig)}`)
    );
    updateSpy.mockRestore();
    expect(okRes.status).toBe(200);
  });
});
