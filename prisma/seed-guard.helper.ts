import crypto from "node:crypto";

const LOCAL_DATABASE_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
  "host.docker.internal",
  "postgres",
]);

const MIN_SEED_PASSWORD_LENGTH = 12;

/** Minimal environment shape accepted by the guards (testable without a full ProcessEnv). */
export type SeedEnv = Record<string, string | undefined>;

/** Extracts the hostname from a PostgreSQL connection string, or null when absent/invalid. */
export function resolveDatabaseHost(rawUrl: string | null | undefined): string | null {
  const raw = rawUrl?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Returns true when the URL points at a local database, false when it points
 * elsewhere, and null when no URL is configured (e.g. unit tests).
 */
export function isLocalDatabaseUrl(rawUrl: string | null | undefined): boolean | null {
  const host = resolveDatabaseHost(rawUrl);
  if (!host) return rawUrl?.trim() ? false : null;
  return LOCAL_DATABASE_HOSTS.has(host);
}

/**
 * Prevents accidental seed execution against production or remote databases.
 *
 * A seed run is allowed when:
 * - `ALLOW_PRODUCTION_SEED=true` is explicitly set, or
 * - the target database is local (or no DATABASE_URL is configured, as in tests)
 *   and NODE_ENV is not production.
 */
export function assertSeedAllowed(env: SeedEnv = process.env): void {
  const explicitAllow = env.ALLOW_PRODUCTION_SEED === "true";

  if (env.NODE_ENV === "production" && !explicitAllow) {
    throw new Error(
      "Refusing to run prisma seed in production without ALLOW_PRODUCTION_SEED=true"
    );
  }

  const localDatabase = isLocalDatabaseUrl(env.DATABASE_URL);
  if (localDatabase === false && !explicitAllow) {
    throw new Error(
      "Refusing to run prisma seed against a non-local database. " +
        "Set ALLOW_PRODUCTION_SEED=true only for an intentional production seed."
    );
  }
}

/**
 * Prevents overwriting existing seeded account password hashes unless explicitly requested.
 */
export function shouldOverwriteSeedPasswords(
  env: SeedEnv = process.env
): boolean {
  return env.RESET_SEED_PASSWORDS === "true";
}

export interface SeedPasswordOptions {
  /**
   * When true and the variable is missing, a random password is generated so the
   * account is created without a known credential. Demo accounts use this.
   * The admin password never falls back.
   */
  fallbackToRandom?: boolean;
}

/**
 * Resolves a seed account password from `SEED_<NAME>_PASSWORD`.
 * Throws for missing/short values unless a random fallback is allowed.
 */
export function resolveSeedPassword(
  name: string,
  env: SeedEnv = process.env,
  options: SeedPasswordOptions = {}
): string {
  const envKey = `SEED_${name.toUpperCase()}_PASSWORD`;
  const configured = env[envKey]?.trim();
  if (configured) {
    if (configured.length < MIN_SEED_PASSWORD_LENGTH) {
      throw new Error(`${envKey} must be at least ${MIN_SEED_PASSWORD_LENGTH} characters long`);
    }
    return configured;
  }
  if (options.fallbackToRandom) {
    return crypto.randomBytes(24).toString("base64url");
  }
  throw new Error(
    `${envKey} is required to seed an account. Generate one with: openssl rand -base64 32`
  );
}
