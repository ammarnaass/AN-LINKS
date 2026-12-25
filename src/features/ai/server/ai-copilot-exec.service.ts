import { prisma } from "@/shared/db";
import { getActiveAdminGrantWhere, getActiveSubscriptionWhere } from "@/shared/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";
import { readAiPrefsAndCheckQuota } from "./ai-copilot.service";
import {
  type CopilotExecutionResult,
  runBioSuggestMode,
  runLinkSuggestMode,
} from "./ai-copilot-modes.helper";

export type { CopilotExecutionResult };

/** Check whether a creator's active plan & daily AI quota permit blueprint/product generation. */
export async function hasAiProductQuotaAllowance(userId: string, role?: string | null): Promise<boolean> {
  if (role === "ADMIN") return true;
  const [sub, grant] = await Promise.all([
    prisma.userSubscription.findFirst({
      where: { userId, ...getActiveSubscriptionWhere() },
      include: { plan: { include: { quotas: true } } },
    }),
    typeof prisma.adminSubscriptionGrant?.findFirst === "function"
      ? prisma.adminSubscriptionGrant.findFirst({
          where: { userId, ...getActiveAdminGrantWhere() },
          orderBy: { createdAt: "desc" },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
  ]);
  const effectivePlan = grant?.plan ?? sub?.plan;
  const planSlug = effectivePlan?.slug || "free";
  const quota = await readAiPrefsAndCheckQuota(userId, planSlug, role);
  return effectivePlan?.quotas?.allowAiCopilot !== false && quota.allowed;
}

/** Check plan entitlement + daily quota, then run `bio_suggest` or `link_suggest` mode. */
export async function executeAiCopilotAction(params: {
  userId: string;
  userRole: string;
  reqLocale: Locale;
  body: { mode?: string; niche?: string; url?: string; locale?: string };
  resolveLocaleOverride: (rawLocale: string) => Locale;
}): Promise<CopilotExecutionResult> {
  const { userId, userRole, reqLocale, body, resolveLocaleOverride } = params;
  const copy = getAiCopilotCopy(reqLocale);
  let planSlug = "business";

  if (userRole !== "ADMIN") {
    const [activeSub, activeGrant] = await Promise.all([
      prisma.userSubscription.findFirst({
        where: { userId, ...getActiveSubscriptionWhere() },
        include: { plan: { include: { quotas: true } } },
      }),
      typeof prisma.adminSubscriptionGrant?.findFirst === "function"
        ? prisma.adminSubscriptionGrant.findFirst({
            where: { userId, ...getActiveAdminGrantWhere() },
            orderBy: { createdAt: "desc" },
            include: { plan: { include: { quotas: true } } },
          })
        : Promise.resolve(null),
    ]);
    const effectivePlan =
      activeGrant?.plan?.quotas?.allowAiCopilot
        ? activeGrant.plan
        : activeSub?.plan?.quotas?.allowAiCopilot
          ? activeSub.plan
          : activeGrant?.plan || activeSub?.plan;
    if (!effectivePlan?.quotas?.allowAiCopilot) {
      return { status: 403, body: { success: false, error: copy.upgradeRequired } };
    }
    planSlug = effectivePlan.slug || "pro";
  }

  const quotaCheck = await readAiPrefsAndCheckQuota(userId, planSlug, userRole);
  if (!quotaCheck.allowed) {
    return { status: 429, body: { success: false, error: copy.dailyLimit(quotaCheck.dailyLimit) } };
  }

  const activeLocale = body.locale ? resolveLocaleOverride(body.locale) : reqLocale;
  const activeCopy = getAiCopilotCopy(activeLocale);

  if (body.mode === "bio_suggest") {
    const cleanNiche = (body.niche || quotaCheck.prefs.niche || activeCopy.defaultNiche).trim();
    const toneHint = quotaCheck.prefs.tone || "professional";
    return runBioSuggestMode({ userId, activeLocale, cleanNiche, toneHint, activeCopy });
  }

  if (body.mode === "link_suggest") {
    return runLinkSuggestMode({ userId, rawUrl: (body.url || "").trim(), activeCopy });
  }

  return { status: 400, body: { success: false, error: activeCopy.unsupportedMode } };
}
