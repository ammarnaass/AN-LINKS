import { isLocalDatabaseUrl } from "../../prisma/seed-guard.helper";

/**
 * Safety guard loaded before every Vitest integration test suite.
 * Prevents accidental writes or permanent test-account leaks into dev/prod DBs.
 */
const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
const allowCurrentDb = process.env.ALLOW_INTEGRATION_ON_CURRENT_DB === "true";

if (testDbUrl) {
  const isLocal = isLocalDatabaseUrl(testDbUrl);
  let dbName = "";
  try {
    dbName = new URL(testDbUrl).pathname.replace(/^\//, "");
  } catch {
    dbName = "";
  }
  if (isLocal !== true || !dbName.endsWith("_test")) {
    throw new Error(
      `Refusing to run integration tests: TEST_DATABASE_URL must point to a local database ending in "_test" (got "${dbName || "invalid"}").`
    );
  }
  process.env.DATABASE_URL = testDbUrl;
  delete process.env.DATABASE_URL_POOLED;
  delete process.env.POSTGRES_URL;
  delete process.env.PRISMA_DATABASE_URL;
} else if (!allowCurrentDb) {
  const currentUrl =
    process.env.DATABASE_URL ||
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_URL ||
    process.env.PRISMA_DATABASE_URL;
  const isLocal = isLocalDatabaseUrl(currentUrl);
  if (isLocal === false || process.env.NODE_ENV === "production") {
    throw new Error(
      "Refusing to run integration tests against a non-local or production database. " +
        "Set TEST_DATABASE_URL pointing to a local *_test database, or explicitly set ALLOW_INTEGRATION_ON_CURRENT_DB=true."
    );
  }
}
