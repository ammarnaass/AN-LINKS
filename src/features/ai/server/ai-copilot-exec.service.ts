import { prisma } from "@/shared/db";
import { getActiveAdminGrantWhere, getActiveSubscriptionWhere } from "@/shared/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";
import {
  extractOpenGraphMetadata,
  readAiPrefsAndCheckQuota,
  recordAiUsage,
} from "./ai-copilot.service";

export interface CopilotExecutionResult {
  status: number;
  body: Record<string, unknown>;
}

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

async function runBioSuggestMode(params: {
  userId: string;
  activeLocale: Locale;
  cleanNiche: string;
  toneHint: string;
  activeCopy: ReturnType<typeof getAiCopilotCopy>;
}): Promise<CopilotExecutionResult> {
  const { userId, activeLocale, cleanNiche, toneHint, activeCopy } = params;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey) {
    try {
      const langWord = activeLocale === "fr" ? "French" : activeLocale === "en" ? "English" : "Arabic";
      const prompt = `As a Bio Link marketing copywriter, using a ${toneHint} tone, suggest 3 short engaging bio texts in ${langWord} for someone working in "${cleanNiche}" (15-25 words each, with an emoji). Return JSON array of 3 strings only.`;
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const textResponse = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const tokens = Number(data?.usageMetadata?.totalTokenCount) || 350;
        if (textResponse) {
          const parsed = JSON.parse(textResponse);
          if (Array.isArray(parsed) && parsed.length >= 3) {
            await recordAiUsage(userId, tokens);
            return {
              status: 200,
              body: { success: true, suggestions: parsed, data: { bio: parsed[0], options: parsed } },
            };
          }
        }
      }
    } catch (e) {
      console.error("Gemini bio generate error, using fallback:", e);
    }
  }

  const fallbackSuggestions = activeCopy.bioSuggestions(cleanNiche);
  await recordAiUsage(userId, 0);
  return {
    status: 200,
    body: {
      success: true,
      isFallback: true,
      fallbackReason: apiKey ? "GEMINI_UNAVAILABLE" : "GEMINI_KEY_NOT_CONFIGURED",
      suggestions: fallbackSuggestions,
      data: { bio: fallbackSuggestions[0], options: fallbackSuggestions },
    },
  };
}

async function runLinkSuggestMode(params: {
  userId: string;
  rawUrl: string;
  activeCopy: ReturnType<typeof getAiCopilotCopy>;
}): Promise<CopilotExecutionResult> {
  const { userId, rawUrl, activeCopy } = params;
  const targetUrl = rawUrl.toLowerCase();

  let [title, description] = activeCopy.linkDefaults.generic;
  let suggestedIcon = "ExternalLink";

  if (targetUrl.includes("youtube.com") || targetUrl.includes("youtu.be")) {
    [title, description] = activeCopy.linkDefaults.youtube;
    suggestedIcon = "Youtube";
  } else if (targetUrl.includes("instagram.com")) {
    [title, description] = activeCopy.linkDefaults.instagram;
    suggestedIcon = "Instagram";
  } else if (targetUrl.includes("twitter.com") || targetUrl.includes("x.com")) {
    [title, description] = activeCopy.linkDefaults.twitter;
    suggestedIcon = "Twitter";
  } else if (targetUrl.includes("tiktok.com")) {
    [title, description] = activeCopy.linkDefaults.tiktok;
    suggestedIcon = "Video";
  } else if (targetUrl.includes("salla.sa") || targetUrl.includes("zid.sa") || targetUrl.includes("store")) {
    [title, description] = activeCopy.linkDefaults.store;
    suggestedIcon = "ShoppingBag";
  } else if (targetUrl.includes("podcasts") || targetUrl.includes("spotify.com")) {
    [title, description] = activeCopy.linkDefaults.podcast;
    suggestedIcon = "Mic";
  }

  if (rawUrl) {
    const og = await extractOpenGraphMetadata(rawUrl);
    if (og.title) title = og.title;
    if (og.description) description = og.description;
  }

  await recordAiUsage(userId, 120);
  return {
    status: 200,
    body: { success: true, title, suggestedIcon, description, data: { title, suggestedIcon, description } },
  };
}
