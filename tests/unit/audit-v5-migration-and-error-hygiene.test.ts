import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getSafeApiErrorMessage } from "@/shared/lib/safe-api-error";

describe("Plan 7 Task 6: Prisma SQL Baseline Migration, API Safe Errors & Honest Live E2E", () => {
  it("contains baseline PostgreSQL migration lock and SQL schema with core tables", () => {
    const lockPath = path.resolve(process.cwd(), "prisma/migrations/migration_lock.toml");
    const sqlPath = path.resolve(process.cwd(), "prisma/migrations/0001_init/migration.sql");

    expect(fs.existsSync(lockPath)).toBe(true);
    expect(fs.existsSync(sqlPath)).toBe(true);

    const lockText = fs.readFileSync(lockPath, "utf8");
    const sqlText = fs.readFileSync(sqlPath, "utf8");

    expect(lockText).toContain('provider = "postgresql"');
    expect(sqlText).toContain('CREATE TABLE "User"');
    expect(sqlText).toContain('CREATE TABLE "DigitalOrder"');
    expect(sqlText).toContain('CREATE TABLE "FinancialInvoice"');
    expect(sqlText).toContain('CREATE TABLE "NfcCardOrder"');
  });

  it("wires db:migrate:deploy in package.json and CI, and checks manual redirect + EN/FR in e2e-live-test.mjs", () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf8"));
    expect(pkg.scripts["db:migrate:deploy"]).toBeTruthy();
    expect(pkg.scripts["test:e2e"]).toBeTruthy();

    const ciText = fs.readFileSync(path.resolve(process.cwd(), ".github/workflows/ci.yml"), "utf8");
    expect(ciText).toContain("prisma migrate deploy");

    const e2eText = fs.readFileSync(path.resolve(process.cwd(), "tests/e2e-live-test.mjs"), "utf8");
    expect(e2eText).toContain('redirect: "manual"');
    expect(e2eText).toContain("307");
    expect(e2eText).toContain("dir=\"ltr\"");
  });

  it("blocks raw database/stack leaks with getSafeApiErrorMessage on 500 catches", () => {
    const dbErr = new Error("Invalid `prisma.digitalOrder.findUnique()` invocation:\nCan't reach database server at `db.internal:5432`");
    expect(getSafeApiErrorMessage(dbErr, "تعذر معالجة الطلب", 500)).toBe("تعذر معالجة الطلب");
    expect(getSafeApiErrorMessage(dbErr, "تعذر معالجة الطلب", 400)).toBe("تعذر معالجة الطلب");

    const domainErr = new Error("الكوبون غير صالح أو منتهي الصلاحية");
    expect(getSafeApiErrorMessage(domainErr, "فشل التحقق", 400)).toBe("الكوبون غير صالح أو منتهي الصلاحية");
    expect(getSafeApiErrorMessage(domainErr, "فشل التحقق", 500)).toBe("فشل التحقق");
  });
});
