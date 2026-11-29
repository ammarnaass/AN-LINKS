import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  processAllCreatorsAbandonedRecovery,
  processPendingDripSequences,
} from "@/features/newsletter/server/email-drip.service";
import { processMembershipLifecycle } from "@/features/courses/server/membership-renewal.service";

function isAuthorizedCronRequest(authHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || !authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function handleMarketingAutomations(req: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json({ error: "CRON_NOT_CONFIGURED" }, { status: 500 });
  }
  if (!isAuthorizedCronRequest(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const [dripResult, recoveryResult, membershipResult] = await Promise.all([
    processPendingDripSequences(),
    processAllCreatorsAbandonedRecovery(),
    processMembershipLifecycle(),
  ]);

  return NextResponse.json({
    success: true,
    drip: dripResult,
    recovery: recoveryResult,
    memberships: membershipResult,
  });
}

export async function GET(req: NextRequest) {
  return handleMarketingAutomations(req);
}

export async function POST(req: NextRequest) {
  return handleMarketingAutomations(req);
}
