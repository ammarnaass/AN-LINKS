import { NextRequest, NextResponse } from "next/server";
import {
  processAllCreatorsAbandonedRecovery,
  processPendingDripSequences,
} from "@/features/newsletter/server/email-drip.service";
import { processMembershipLifecycle } from "@/features/courses/server/membership-renewal.service";
import { expireStaleUserSubscriptions } from "@/features/subscriptions/server/active-subscription.helper";
import { authorizeCronRequest, safeRun } from "@/shared/lib/cron-auth";

export const maxDuration = 60;

async function handleMarketingAutomations(req: NextRequest) {
  const authError = authorizeCronRequest(req);
  if (authError) return authError;

  const partialErrors: string[] = [];
  const [dripResult, recoveryResult, membershipResult, subscriptionResult] = await Promise.all([
    safeRun(
      partialErrors,
      "drip",
      () => processPendingDripSequences(),
      { stepsEvaluated: 0, sentCount: 0, timedOut: false }
    ),
    safeRun(
      partialErrors,
      "recovery",
      () => processAllCreatorsAbandonedRecovery(),
      { creatorsProcessed: 0, totalRecovered: 0 }
    ),
    safeRun(
      partialErrors,
      "memberships",
      () => processMembershipLifecycle(),
      { remindersSent: 0, expiredSuspended: 0 }
    ),
    safeRun(
      partialErrors,
      "subscriptions",
      () => expireStaleUserSubscriptions(),
      { expiredCount: 0, canceledCount: 0, downgradedUsersCount: 0 }
    ),
  ]);

  return NextResponse.json(
    {
      success: partialErrors.length === 0,
      partialErrors: partialErrors.length > 0 ? partialErrors : undefined,
      drip: dripResult,
      recovery: recoveryResult,
      memberships: membershipResult,
      subscriptions: subscriptionResult,
    },
    { status: partialErrors.length === 0 ? 200 : 207 }
  );
}

export async function GET(req: NextRequest) {
  return handleMarketingAutomations(req);
}

export async function POST(req: NextRequest) {
  return handleMarketingAutomations(req);
}
