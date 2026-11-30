import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { processPendingOutboxBatch } from "@/features/webhooks";
import { settleEscrowCommissions } from "@/features/affiliate/server/affiliate.service";
import { expireStalePendingBookings } from "@/features/appointments";
import {
  processPendingDripSequences,
  processAllCreatorsAbandonedRecovery,
} from "@/features/newsletter/server/email-drip.service";

function isAuthorizedCronRequest(authHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || !authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function handleCronDispatch(req: NextRequest) {
  try {
    if (!process.env.CRON_SECRET?.trim()) {
      return NextResponse.json({ error: "CRON_NOT_CONFIGURED" }, { status: 500 });
    }

    const authHeader = req.headers.get("authorization");
    if (!isAuthorizedCronRequest(authHeader)) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const partialErrors: string[] = [];
    const safeRun = async <T,>(name: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        partialErrors.push(`${name}: ${err instanceof Error ? err.message : "FAILED"}`);
        return fallback;
      }
    };

    const [outboxResult, settledCommissions, expiredBookings, dripResult, recoveryResult] = await Promise.all([
      safeRun<Awaited<ReturnType<typeof processPendingOutboxBatch>> | null>("outbox", () => processPendingOutboxBatch(50), null),
      safeRun("escrow", () => settleEscrowCommissions(), 0),
      safeRun("bookings", () => expireStalePendingBookings(), 0),
      safeRun("drip", () => processPendingDripSequences(), { stepsEvaluated: 0, sentCount: 0 }),
      safeRun("recovery", () => processAllCreatorsAbandonedRecovery(), { creatorsProcessed: 0, totalRecovered: 0 }),
    ]);

    return NextResponse.json(
      {
        success: partialErrors.length === 0,
        partialErrors: partialErrors.length > 0 ? partialErrors : undefined,
        ...(outboxResult ?? {}),
        settledCommissions,
        expiredBookings,
        dripResult,
        recoveryResult,
      },
      { status: partialErrors.length === 0 ? 200 : 207 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "OUTBOX_WORKER_ERROR";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return handleCronDispatch(req);
}

export async function POST(req: NextRequest) {
  return handleCronDispatch(req);
}

