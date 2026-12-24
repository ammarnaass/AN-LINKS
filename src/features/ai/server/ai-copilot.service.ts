import { prisma } from "@/shared/db";
import { safePinnedWebhookGet } from "@/features/webhooks/server";

const DAILY_AI_LIMITS: Record<string, number> = {
  free: 0,
  pro: 100,
  business: 500,
};

export function resolveDailyAiLimit(planSlug?: string | null, role?: string | null): number {
  if (role === "ADMIN") return 10_000;
  const key = (planSlug || "free").toLowerCase();
  if (!(key in DAILY_AI_LIMITS)) {
    console.warn(`[ai-copilot] Unknown planSlug for AI limit lookup: ${planSlug}`);
  }
  return DAILY_AI_LIMITS[key] ?? 100;
}

export async function readAiPrefsAndCheckQuota(
  userId: string,
  planSlug?: string | null,
  role?: string | null
): Promise<{
  allowed: boolean;
  dailyUsed: number;
  dailyLimit: number;
  prefs: { tone?: string; niche?: string };
}> {
  const dailyLimit = resolveDailyAiLimit(planSlug, role);
  const today = new Date().toISOString().slice(0, 10);
  try {
    const p = await prisma.profile?.findUnique?.({
      where: { userId },
      select: { aiPreferences: true },
    });
    const raw = p?.aiPreferences && typeof p.aiPreferences === "object"
      ? (p.aiPreferences as Record<string, unknown>)
      : {};
    const dailyUsed = raw.dailyDate === today && typeof raw.dailyCount === "number" ? raw.dailyCount : 0;
    return {
      allowed: dailyUsed < dailyLimit,
      dailyUsed,
      dailyLimit,
      prefs: {
        tone: typeof raw.tone === "string" ? raw.tone : undefined,
        niche: typeof raw.niche === "string" ? raw.niche : undefined,
      },
    };
  } catch {
    return {
      allowed: process.env.NODE_ENV === "test",
      dailyUsed: 0,
      dailyLimit,
      prefs: {},
    };
  }
}

export async function recordAiUsage(userId: string, estimatedTokens = 350) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    if (!prisma.profile?.findUnique || !prisma.profile?.update) return;
    const p = await prisma.profile.findUnique({ where: { userId }, select: { aiPreferences: true } });
    if (!p) return;
    const prev = (p.aiPreferences && typeof p.aiPreferences === "object"
      ? p.aiPreferences
      : {}) as Record<string, unknown>;
    const totalGenerations = typeof prev.totalGenerations === "number" ? prev.totalGenerations + 1 : 1;
    const dailyCount = prev.dailyDate === today && typeof prev.dailyCount === "number" ? prev.dailyCount + 1 : 1;
    const totalTokens = typeof prev.totalTokens === "number" ? prev.totalTokens + estimatedTokens : estimatedTokens;

    await prisma.profile.update({
      where: { userId },
      data: {
        aiPreferences: {
          ...prev,
          totalGenerations,
          dailyDate: today,
          dailyCount,
          totalTokens,
        } as object,
      },
    });
  } catch {
    // Best-effort telemetry update
  }
}

export async function extractOpenGraphMetadata(targetUrl: string): Promise<{ title?: string; description?: string }> {
  if (process.env.NODE_ENV === "test") return {};
  try {
    const res = await safePinnedWebhookGet({
      url: targetUrl,
      timeoutMs: 2500,
      maxBytes: 48_000,
      headers: { "User-Agent": "ANLinks-MetadataBot/1.0" },
    });
    if (!res.ok || !res.body) return {};
    const html = res.body;
    const ogTitle =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{2,140})["']/i)?.[1] ||
      html.match(/<title[^>]*>([^<]{2,140})<\/title>/i)?.[1];
    const ogDesc =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{2,220})["']/i)?.[1] ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{2,220})["']/i)?.[1];
    return { title: ogTitle?.trim(), description: ogDesc?.trim() };
  } catch {
    return {};
  }
}
