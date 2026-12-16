import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/shared/db";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { updateAdminCurrency } from "@/features/admin/server/financials/currencies.service";
import * as currenciesRoute from "@/app/api/currencies/route";

describe("Currency System & Official Base Switch Integration", () => {
  const adminEmail = `cur_admin_${Date.now()}@anlinks.dev`;
  let adminId = "";
  let originalBaseCode = "SAR";

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        username: `cur_admin_${Date.now()}`,
        role: "ADMIN",
      },
    });
    adminId = admin.id;

    const currentBase = await prisma.currencyConfig.findFirst({
      where: { isBaseCurrency: true },
      select: { code: true },
    });
    originalBaseCode = currentBase?.code || "SAR";
  });

  afterAll(async () => {
    if (originalBaseCode) {
      await prisma.$transaction(async (tx) => {
        await tx.currencyConfig.updateMany({
          where: { code: { not: originalBaseCode } },
          data: { isBaseCurrency: false },
        });
        await tx.currencyConfig.update({
          where: { code: originalBaseCode },
          data: { isBaseCurrency: true, isActive: true },
        });
      });
    }
    if (adminId) {
      await prisma.financialAuditLog.deleteMany({ where: { adminId } });
      await prisma.user.delete({ where: { id: adminId } }).catch(() => {});
    }
  });

  it("enforces at most one official base currency via PostgreSQL partial unique index", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "CurrencyConfig" SET "isBaseCurrency" = true WHERE "code" = 'AED'`
      )
    ).rejects.toThrow();
  });

  it("atomically switches official base currency to AED, reflects in catalog & GET /api/currencies, and logs audit", async () => {
    const switched = await updateAdminCurrency(
      "AED",
      { code: "AED", isBaseCurrency: true },
      adminId
    );
    expect(switched.code).toBe("AED");
    expect(switched.isBaseCurrency).toBe(true);

    const catalog = await getActiveCurrencyCatalog();
    expect(catalog.baseCurrency).toBe("AED");

    const req = new NextRequest("http://localhost:3000/api/currencies");
    const res = await currenciesRoute.GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.baseCurrency).toBe("AED");

    const audit = await prisma.financialAuditLog.findFirst({
      where: { adminId, action: "SET_BASE_CURRENCY", entityId: "AED" },
    });
    expect(audit).not.toBeNull();

    // Restore back to SAR cleanly
    await updateAdminCurrency(originalBaseCode, { code: originalBaseCode, isBaseCurrency: true }, adminId);
    const restoredCatalog = await getActiveCurrencyCatalog();
    expect(restoredCatalog.baseCurrency).toBe(originalBaseCode);
  });
});
