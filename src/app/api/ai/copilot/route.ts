import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  extractOpenGraphMetadata,
  readAiPrefsAndCheckQuota,
  recordAiUsage,
} from "@/features/ai/ai-copilot.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";

interface CopilotRequestBody {
  mode: "bio_suggest" | "link_suggest";
  niche?: string;
  url?: string;
  currentBio?: string;
  locale?: string;
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(req);
  const copy = getAiCopilotCopy(reqLocale);

  try {
    const limited = await enforceRateLimitAsync(req, "ai_copilot", { maxAttempts: 10, windowMs: 60 * 1000 });
    if (limited) return limited;

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: copy.authRequired }, { status: 401 });
    }

    const userId = session.user.id;
    const userRole = session.user.role;
    let planSlug = "agency";

    if (userRole !== "ADMIN") {
      const activeSub = await prisma.userSubscription.findFirst({
        where: { userId, ...getActiveSubscriptionWhere() },
        include: { plan: { include: { quotas: true } } },
      });

      if (!activeSub?.plan?.quotas?.allowAiCopilot) {
        return NextResponse.json(
          { success: false, error: copy.upgradeRequired },
          { status: 403 }
        );
      }
      planSlug = activeSub.plan.slug || "pro";
    }

    const quotaCheck = await readAiPrefsAndCheckQuota(userId, planSlug, userRole);
    if (!quotaCheck.allowed) {
      return NextResponse.json(
        { success: false, error: copy.dailyLimit(quotaCheck.dailyLimit) },
        { status: 429 }
      );
    }

    const body: CopilotRequestBody = await req.json().catch(() => ({ mode: "bio_suggest" }));
    const activeLocale = body.locale ? resolveApiLocale(req, body.locale) : reqLocale;
    const activeCopy = getAiCopilotCopy(activeLocale);
    const { mode, niche, url } = body;
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (mode === "bio_suggest") {
      const cleanNiche = (niche || quotaCheck.prefs.niche || activeCopy.defaultNiche).trim();
      const toneHint = quotaCheck.prefs.tone || "professional";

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
                return NextResponse.json({
                  success: true,
                  suggestions: parsed,
                  data: { bio: parsed[0], options: parsed },
                });
              }
            }
          }
        } catch (e) {
          console.error("Gemini bio generate error, using fallback:", e);
        }
      }

      const fallbackSuggestions = activeCopy.bioSuggestions(cleanNiche);
      await recordAiUsage(userId, 0);
      return NextResponse.json({
        success: true,
        suggestions: fallbackSuggestions,
        data: { bio: fallbackSuggestions[0], options: fallbackSuggestions },
      });
    }

    if (mode === "link_suggest") {
      const rawUrl = (url || "").trim();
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
      return NextResponse.json({
        success: true,
        title,
        suggestedIcon,
        description,
        data: { title, suggestedIcon, description },
      });
    }

    return NextResponse.json({ success: false, error: activeCopy.unsupportedMode }, { status: 400 });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, copy.serverError, 500, "AI Copilot handler error");
  }
}
