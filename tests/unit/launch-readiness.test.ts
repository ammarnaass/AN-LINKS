import { describe, it, expect } from "vitest";
// @ts-expect-error JS ESM module without declaration file
import { evaluateLaunchReadiness } from "../../scripts/lib/launch-readiness.mjs";

const validEnv = {
  NODE_ENV: "production",
  NEXTAUTH_URL: "https://anlinks.dev",
  NEXT_PUBLIC_APP_URL: "https://anlinks.dev",
  NEXTAUTH_SECRET: "a".repeat(48),
  PAYMENT_ENCRYPTION_KEY: "0123456789abcdef".repeat(4),
  DATABASE_URL: "postgresql://user:pass@db.example.com:5432/an_links",
  MOYASAR_SECRET_KEY: "sk_live_abc123",
  MOYASAR_WEBHOOK_SECRET: "whsec_live_abc123",
  S3_ENDPOINT: "https://r2.example.com",
  S3_BUCKET: "an-links-media",
  S3_ACCESS_KEY_ID: "AKIAEXAMPLEKEY",
  S3_SECRET_ACCESS_KEY: "s3-secret-value",
  S3_PUBLIC_URL: "https://media.anlinks.dev",
  RESEND_API_KEY: "re_live_abc123",
  EMAIL_FROM: "AN LINKS <noreply@anlinks.dev>",
  CRON_SECRET: "cron-secret-1234567890",
};

describe("evaluateLaunchReadiness", () => {
  it("passes a complete production env", () => {
    const result = evaluateLaunchReadiness(validEnv);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects localhost/non-HTTPS public URLs", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, NEXTAUTH_URL: "http://localhost:3000" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, NEXT_PUBLIC_APP_URL: "http://anlinks.dev" }).ok).toBe(false);
  });

  it("rejects missing PSP credentials or unpaired webhook secret", () => {
    const { MOYASAR_SECRET_KEY, MOYASAR_WEBHOOK_SECRET, ...noPsp } = validEnv;
    expect(evaluateLaunchReadiness(noPsp).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, MOYASAR_WEBHOOK_SECRET: undefined }).ok).toBe(false);
  });

  it("rejects placeholder secrets and short keys", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, NEXTAUTH_SECRET: "short" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, PAYMENT_ENCRYPTION_KEY: "dummy".repeat(12) }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, MOYASAR_SECRET_KEY: "pk_test_dummy_sample" }).ok).toBe(false);
  });

  it("rejects enabled sandbox checkout flags in production", () => {
    expect(evaluateLaunchReadiness({ ...validEnv, ALLOW_SANDBOX_CHECKOUT: "true" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, ALLOW_NFC_SANDBOX_CHECKOUT: "true" }).ok).toBe(false);
    expect(evaluateLaunchReadiness({ ...validEnv, ALLOW_PRODUCTION_SEED: "true" }).ok).toBe(false);
  });

  it("warns for optional scaling/auth services without failing", () => {
    const result = evaluateLaunchReadiness({ ...validEnv, UPSTASH_REDIS_REST_URL: undefined });
    expect(result.ok).toBe(true);
    expect(result.warnings.join(" ")).toContain("UPSTASH_REDIS_REST_URL");
  });
});
