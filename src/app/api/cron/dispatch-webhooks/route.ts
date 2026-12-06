import { NextRequest, NextResponse } from "next/server";
import { processPendingOutboxBatch } from "@/features/webhooks/server";
import { settleEscrowCommissions } from "@/features/affiliate/server/affiliate.service";
import { expireStalePendingBookings } from "@/features/appointments/server";
import { authorizeCronRequest, safeRun } from "@/shared/lib/cron-auth";

export const maxDuration = 60;

async function handleCronDispatch(req: NextRequest) {
  try {
    const authError = authorizeCronRequest(req);
    if (authError) return authError;

    const partialErrors: string[] = [];
    const [outboxResult, settledCommissions, expiredBookings] = await Promise.all([
      safeRun<Awaited<ReturnType<typeof processPendingOutboxBatch>> | null>(
        partialErrors,
        "outbox",
        () => processPendingOutboxBatch(50),
        null
      ),
      safeRun(partialErrors, "escrow", () => settleEscrowCommissions(), 0),
      safeRun(partialErrors, "bookings", () => expireStalePendingBookings(), 0),
    ]);

    return NextResponse.json(
      {
        success: partialErrors.length === 0,
        partialErrors: partialErrors.length > 0 ? partialErrors : undefined,
        ...(outboxResult ?? {}),
        settledCommissions,
        expiredBookings,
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
