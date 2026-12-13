import { describe, it, expect } from "vitest";
import {
  assertSeedAllowed,
  isLocalDatabaseUrl,
  resolveDatabaseHost,
  resolveSeedPassword,
} from "../../prisma/seed-guard.helper";

describe("seed guard — database host", () => {
  it("extracts the hostname from postgres URLs", () => {
    expect(resolveDatabaseHost("postgresql://u:p@localhost:5432/db")).toBe("localhost");
    expect(resolveDatabaseHost("postgresql://u:p@db.prisma.io:5432/postgres")).toBe("db.prisma.io");
    expect(resolveDatabaseHost(undefined)).toBeNull();
    expect(resolveDatabaseHost("not a url")).toBeNull();
  });

  it("classifies local and remote databases", () => {
    expect(isLocalDatabaseUrl("postgresql://u:p@localhost:5432/db")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://u:p@127.0.0.1:5432/db")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://u:p@db.prisma.io:5432/postgres")).toBe(false);
    expect(isLocalDatabaseUrl(undefined)).toBeNull();
    expect(isLocalDatabaseUrl("postgresql://u:p@env-host:5432/db")).toBe(false);
  });
});

describe("seed guard — assertSeedAllowed", () => {
  it("keeps blocking production without the explicit flag", () => {
    expect(() => assertSeedAllowed({ NODE_ENV: "production" })).toThrow(/ALLOW_PRODUCTION_SEED/);
  });

  it("blocks a remote database outside production", () => {
    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://u:p@db.prisma.io:5432/postgres",
      })
    ).toThrow(/non-local database/);
  });

  it("allows a remote database only with the explicit flag", () => {
    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "production",
        ALLOW_PRODUCTION_SEED: "true",
        DATABASE_URL: "postgresql://u:p@db.prisma.io:5432/postgres",
      })
    ).not.toThrow();
  });

  it("allows local and test environments", () => {
    expect(() =>
      assertSeedAllowed({
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://u:p@localhost:5432/db",
      })
    ).not.toThrow();
    expect(() => assertSeedAllowed({ NODE_ENV: "test" })).not.toThrow();
  });

  it("treats malformed DATABASE_URL as remote", () => {
    expect(() =>
      assertSeedAllowed({ NODE_ENV: "development", DATABASE_URL: "postgres://broken" })
    ).toThrow(/non-local database/);
  });
});

describe("seed guard — resolveSeedPassword", () => {
  it("requires SEED_<NAME>_PASSWORD for the admin account", () => {
    expect(() => resolveSeedPassword("ADMIN", {})).toThrow(/SEED_ADMIN_PASSWORD is required/);
  });

  it("rejects short passwords", () => {
    expect(() => resolveSeedPassword("ADMIN", { SEED_ADMIN_PASSWORD: "short" })).toThrow(
      /at least 12 characters/
    );
  });

  it("returns a configured password", () => {
    expect(resolveSeedPassword("ADMIN", { SEED_ADMIN_PASSWORD: "a-strong-password" })).toBe(
      "a-strong-password"
    );
  });

  it("generates a random fallback for demo accounts", () => {
    const first = resolveSeedPassword("CLIENT", {}, { fallbackToRandom: true });
    const second = resolveSeedPassword("CLIENT", {}, { fallbackToRandom: true });
    expect(first.length).toBeGreaterThanOrEqual(20);
    expect(first).not.toBe(second);
  });

  it("never falls back to a known admin password", () => {
    expect(() => resolveSeedPassword("ADMIN", {}, { fallbackToRandom: false })).toThrow();
  });
});
