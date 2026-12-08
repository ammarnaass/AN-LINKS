/**
 * Prevents accidental seed execution in production environments unless explicitly permitted.
 */
export function assertSeedAllowed(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV === "production" && env.ALLOW_PRODUCTION_SEED !== "true") {
    throw new Error(
      "Refusing to run prisma seed in production without ALLOW_PRODUCTION_SEED=true"
    );
  }
}

/**
 * Prevents overwriting existing seeded account password hashes unless explicitly requested.
 */
export function shouldOverwriteSeedPasswords(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return env.RESET_SEED_PASSWORDS === "true";
}
