const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const PLACEHOLDER_PATTERN = /dummy|change-me|example|your-|replace-with|pk_test_/i;

const STORAGE_REQUIRED = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_URL",
];

const EMAIL_REQUIRED = ["RESEND_API_KEY", "EMAIL_FROM"];

const SANDBOX_FLAGS = [
  "ALLOW_SANDBOX_CHECKOUT",
  "ALLOW_NFC_SANDBOX_CHECKOUT",
  "ALLOW_PRODUCTION_SEED",
];

const PROVIDER_SETS = [
  ["MOYASAR_SECRET_KEY", "MOYASAR_WEBHOOK_SECRET"],
  ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  ["TAP_SECRET_KEY", "TAP_WEBHOOK_SECRET"],
  ["TAMARA_API_TOKEN"],
];

const SECRET_KEYS = [
  "NEXTAUTH_SECRET",
  "PAYMENT_ENCRYPTION_KEY",
  "MOYASAR_SECRET_KEY",
  "MOYASAR_WEBHOOK_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "TAP_SECRET_KEY",
  "TAP_WEBHOOK_SECRET",
  "TAMARA_API_TOKEN",
  "S3_SECRET_ACCESS_KEY",
  "RESEND_API_KEY",
  "CRON_SECRET",
];

function read(env, key) {
  const value = env?.[key];
  return typeof value === "string" ? value.trim() : "";
}

function validatePublicUrl(name, value, errors) {
  if (!value) {
    errors.push(`${name} is required`);
    return;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") {
      errors.push(`${name} must use https://`);
      return;
    }
    if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      errors.push(`${name} must not point to localhost`);
    }
  } catch {
    errors.push(`${name} must be a valid URL`);
  }
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ ok: boolean; errors: string[]; warnings: string[] }}
 */
export function evaluateLaunchReadiness(env = process.env) {
  const errors = [];
  const warnings = [];

  if (read(env, "NODE_ENV") !== "production") {
    errors.push("NODE_ENV must be production");
  }

  validatePublicUrl("NEXTAUTH_URL", read(env, "NEXTAUTH_URL"), errors);
  validatePublicUrl("NEXT_PUBLIC_APP_URL", read(env, "NEXT_PUBLIC_APP_URL"), errors);

  const nextAuthSecret = read(env, "NEXTAUTH_SECRET");
  if (nextAuthSecret.length < 32) {
    errors.push("NEXTAUTH_SECRET must be at least 32 characters");
  }

  const encryptionKey = read(env, "PAYMENT_ENCRYPTION_KEY");
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    errors.push("PAYMENT_ENCRYPTION_KEY must be a 64-character hex string");
  }

  const databaseUrl = read(env, "DATABASE_URL");
  if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    errors.push("DATABASE_URL must be a postgres:// or postgresql:// URL");
  }

  const hasProviderSet = PROVIDER_SETS.some((set) => set.every((key) => read(env, key).length > 0));
  if (!hasProviderSet) {
    errors.push("At least one payment provider must be fully configured (secret key + webhook secret)");
  }

  for (const key of STORAGE_REQUIRED) {
    if (!read(env, key)) errors.push(`${key} is required for media storage`);
  }

  for (const key of EMAIL_REQUIRED) {
    if (!read(env, key)) errors.push(`${key} is required for transactional email`);
  }

  const emailFrom = read(env, "EMAIL_FROM");
  if (emailFrom && !emailFrom.includes("@")) {
    warnings.push("EMAIL_FROM does not look like a valid email address");
  }

  const cronSecret = read(env, "CRON_SECRET");
  if (cronSecret.length < 16) {
    errors.push("CRON_SECRET must be at least 16 characters");
  }

  for (const key of SECRET_KEYS) {
    const value = read(env, key);
    if (value && PLACEHOLDER_PATTERN.test(value)) {
      errors.push(`${key} contains a placeholder value`);
    }
  }

  for (const key of SANDBOX_FLAGS) {
    if (read(env, key).toLowerCase() === "true") {
      errors.push(`${key} must not be enabled in production`);
    }
  }

  for (const key of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
    if (!read(env, key)) {
      warnings.push(`${key} is not configured; distributed rate limiting will be degraded`);
    }
  }

  if (!read(env, "GOOGLE_CLIENT_ID") && !read(env, "GOOGLE_CLIENT_SECRET")) {
    warnings.push("Google OAuth not configured");
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings };
}
