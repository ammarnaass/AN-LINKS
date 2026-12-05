import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * Verifies CRON_SECRET presence and Bearer token equality via timing-safe comparison.
 * Returns null when authorized, or an error NextResponse (500 / 401) when rejected.
 */
export function authorizeCronRequest(req: NextRequest): NextResponse | null {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_NOT_CONFIGURED" }, { status: 500 });
  }

  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const expectedHash = crypto.createHash("sha256").update(`Bearer ${cronSecret}`).digest();
  const actualHash = crypto.createHash("sha256").update(authHeader).digest();
  if (!crypto.timingSafeEqual(actualHash, expectedHash)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  return null;
}

/**
 * Executes an isolated cron task, recording any failure into partialErrors and returning fallback.
 */
export async function safeRun<T>(
  partialErrors: string[],
  name: string,
  fn: () => Promise<T>,
  fallback: T
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    partialErrors.push(`${name}: ${err instanceof Error ? err.message : "FAILED"}`);
    return fallback;
  }
}
