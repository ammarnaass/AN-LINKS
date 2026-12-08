import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  assertSeedAllowed,
  shouldOverwriteSeedPasswords,
} from "../../prisma/seed-guard.helper";

describe("Audit v7 Task 1 — Prisma Seed Production Guard & CI E2E Gate", () => {
  it("blocks seeding in production unless ALLOW_PRODUCTION_SEED=true", () => {
    expect(() => assertSeedAllowed({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toThrow(
      /ALLOW_PRODUCTION_SEED/
    );
    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "production",
        ALLOW_PRODUCTION_SEED: "false",
      } as NodeJS.ProcessEnv)
    ).toThrow(/ALLOW_PRODUCTION_SEED/);
    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "production",
        ALLOW_PRODUCTION_SEED: "true",
      } as NodeJS.ProcessEnv)
    ).not.toThrow();
    expect(() => assertSeedAllowed({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).not.toThrow();
  });

  it("does not overwrite existing seed account passwords unless RESET_SEED_PASSWORDS=true", () => {
    expect(shouldOverwriteSeedPasswords({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe(false);
    expect(
      shouldOverwriteSeedPasswords({
        NODE_ENV: "development",
        RESET_SEED_PASSWORDS: "false",
      } as NodeJS.ProcessEnv)
    ).toBe(false);
    expect(
      shouldOverwriteSeedPasswords({
        NODE_ENV: "development",
        RESET_SEED_PASSWORDS: "true",
      } as NodeJS.ProcessEnv)
    ).toBe(true);
  });

  it("wires E2E smoke test execution into .github/workflows/ci.yml", () => {
    const ciPath = path.resolve(process.cwd(), ".github/workflows/ci.yml");
    const ciContent = fs.readFileSync(ciPath, "utf8");
    expect(ciContent).toContain("npm run test:e2e");
    expect(ciContent).toContain("/api/health");
  });

  it("calls assertSeedAllowed and shouldOverwriteSeedPasswords inside prisma/seed.ts", () => {
    const seedPath = path.resolve(process.cwd(), "prisma/seed.ts");
    const seedContent = fs.readFileSync(seedPath, "utf8");
    expect(seedContent).toContain("assertSeedAllowed");
    expect(seedContent).toContain("shouldOverwriteSeedPasswords");
  });
});
