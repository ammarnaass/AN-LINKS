import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/shared/db";
import {
  generateSarieTransactionRef,
  generateSarieAckCode,
  executeSarieB2BWire,
  dispatchInstantSariePayout,
} from "@/features/settings/server/instant-payout.service";

describe("Instant SARIE IPS Automated Payout Engine", () => {
  const testEmail = `sarie_${Date.now()}@anlinks.dev`;
  let testUserId = "";
  const validSaudiIban = "SA0380000000608010167519"; // Valid Al Rajhi Bank IBAN

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        username: `sarie_${Date.now()}`,
        role: "USER",
        profile: { create: { displayName: "مستفيد سريع" } },
        payoutProfile: {
          create: {
            bankName: "مصرف الراجحي",
            bankCode: "RJHI",
            iban: validSaudiIban,
            beneficiaryName: "عبدالله محمد الغامدي",
            isVerified: true,
          },
        },
      },
    });
    testUserId = user.id;

    // Provide legitimate settled digital product revenue >= 850 SAR so live balance check passes
    const product = await prisma.digitalProduct.create({
      data: {
        creatorId: testUserId,
        title: "دورة تجارة إلكترونية متقدمة",
        price: 1000,
        currency: "SAR",
        productType: "DIGITAL",
        fileUrl: "https://cdn.anlinks.dev/course.pdf",
        isActive: true,
      },
    });
    await prisma.digitalOrder.create({
      data: {
        productId: product.id,
        creatorId: testUserId,
        buyerEmail: "sarie_buyer@anlinks.dev",
        amount: 1000,
        creatorNetAmount: 950,
        currency: "SAR",
        status: "PAID",
        isSandbox: false,
      },
    });
  });

  afterAll(async () => {
    if (testUserId) {
      await prisma.digitalOrder.deleteMany({ where: { creatorId: testUserId } }).catch(() => {});
      await prisma.digitalProduct.deleteMany({ where: { creatorId: testUserId } }).catch(() => {});
      await prisma.payoutRequest.deleteMany({ where: { userId: testUserId } }).catch(() => {});
      await prisma.creatorPayoutProfile.deleteMany({ where: { userId: testUserId } }).catch(() => {});
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("generates SARIE IPS compliant transaction references and ACK codes", () => {
    const txRef = generateSarieTransactionRef();
    expect(txRef).toMatch(/^IPS-\d{8}-[0-9A-F]{8}$/);

    const ackCode = generateSarieAckCode();
    expect(ackCode).toMatch(/^ACK-SARIE-\d{6}$/);
  });

  it("rejects invalid IBANs and executes wire for valid Saudi IBANs", async () => {
    // 1. Invalid IBAN
    const badWire = await executeSarieB2BWire({
      payoutId: "p_123",
      beneficiaryIban: "SA9900000000000000000000", // Invalid checksum
      beneficiaryName: "أحمد",
      bankCode: "SA",
      bankName: "بنك",
      amount: 500,
      currency: "SAR",
    });
    expect(badWire.success).toBe(false);
    expect(badWire.status).toBe("FAILED");
    expect(badWire.ackCode).toBe("ERR-IBAN-INVALID");

    // 2. Valid Saudi IBAN
    const goodWire = await executeSarieB2BWire({
      payoutId: "p_456",
      beneficiaryIban: validSaudiIban,
      beneficiaryName: "عبدالله محمد الغامدي",
      bankCode: "RJHI",
      bankName: "مصرف الراجحي",
      amount: 1250.5,
      currency: "SAR",
    });
    expect(goodWire.success).toBe(true);
    expect(goodWire.status).toBe("SETTLED");
    expect(goodWire.txRef).toMatch(/^IPS-/);
    expect(goodWire.ackCode).toMatch(/^ACK-SARIE-/);
    expect(goodWire.recipientIbanMasked).toContain("SA03 **** 7519");
  });

  it("dispatches automated instant SARIE payout and updates database records", async () => {
    const payout = await prisma.payoutRequest.create({
      data: {
        userId: testUserId,
        amount: 850.0,
        currency: "SAR",
        status: "PENDING",
      },
    });

    const result = await dispatchInstantSariePayout(payout.id);

    expect(result.payoutId).toBe(payout.id);
    expect(result.status).toBe("TRANSFERRED");
    expect(result.payoutRail).toBe("SARIE_INSTANT");
    expect(result.sarieTxRef).toMatch(/^IPS-/);
    expect(result.sarieAckCode).toMatch(/^ACK-SARIE-/);
    expect(result.sarieExecutionTime).toBeTruthy();

    // Verify database state directly
    const dbPayout = await prisma.payoutRequest.findUniqueOrThrow({ where: { id: payout.id } });
    expect(dbPayout.status).toBe("TRANSFERRED");
    expect(dbPayout.payoutRail).toBe("SARIE_INSTANT");
    expect(dbPayout.transferReference).toBe(result.sarieTxRef);
    expect(dbPayout.sarieAckCode).toBe(result.sarieAckCode);
    expect(dbPayout.sarieExecutionTime).toBeInstanceOf(Date);
  });

  it("blocks executeSarieB2BWire in production unless ENABLE_SANDBOX_SARIE_WIRE=true", async () => {
    const origEnv = process.env.NODE_ENV;
    const origWire = process.env.ENABLE_SANDBOX_SARIE_WIRE;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ENABLE_SANDBOX_SARIE_WIRE;

      const blocked = await executeSarieB2BWire({
        payoutId: "p_prod",
        beneficiaryIban: validSaudiIban,
        beneficiaryName: "عبدالله",
        bankCode: "RJHI",
        bankName: "مصرف الراجحي",
        amount: 500,
        currency: "SAR",
      });
      expect(blocked.success).toBe(false);
      expect(blocked.status).toBe("FAILED");
      expect(blocked.ackCode).toBe("ERR-SARIE-DISABLED");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
      process.env.ENABLE_SANDBOX_SARIE_WIRE = origWire;
    }
  });
});
