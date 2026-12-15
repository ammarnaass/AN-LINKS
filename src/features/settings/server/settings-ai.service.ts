import { prisma } from "@/shared/db";
import { resolveDailyAiLimit } from "@/features/ai/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { validateAiSettings, type AiSettingsInput } from "../validators/ai-settings.validator";
import { getActiveSubscription } from "./subscription.service";

interface StoredAiPrefs extends AiSettingsInput {
  totalGenerations: number;
  dailyUsed?: number;
}

function parseAiPrefs(raw: unknown): StoredAiPrefs {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const today = new Date().toISOString().slice(0, 10);
  return {
    tone: (typeof obj.tone === "string" ? obj.tone : "professional") as AiSettingsInput["tone"],
    niche: typeof obj.niche === "string" && obj.niche.trim() ? obj.niche : "صانع محتوى محترف",
    autoSuggestTitle: obj.autoSuggestTitle !== false,
    totalGenerations: typeof obj.totalGenerations === "number" ? obj.totalGenerations : 0,
    dailyUsed: obj.dailyDate === today && typeof obj.dailyCount === "number" ? obj.dailyCount : 0,
  };
}

/** Fetch creator AI preferences and active plan Copilot quota. */
export async function getCreatorAiSettingsWithQuota(userId: string, userRole: string | undefined, locale: Locale) {
  const [profile, sub] = await Promise.all([
    prisma.profile.findUnique({ where: { userId }, select: { aiPreferences: true } }),
    getActiveSubscription(userId),
  ]);
  const current = parseAiPrefs(profile?.aiPreferences);
  const allowed = userRole === "ADMIN" || Boolean(sub.quotas.allowAiCopilot);
  return {
    data: current,
    quota: {
      model: "Gemini 2.5 Flash",
      status: allowed ? "ACTIVE" : "LOCKED",
      allowed,
      tier: sub.plan.slug.toUpperCase(),
      planName: locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn,
      dailyUsed: current.dailyUsed ?? 0,
      dailyLimit: resolveDailyAiLimit(sub.plan.slug, userRole),
    },
  };
}

/** Validate and save creator AI preferences while preserving cumulative generation counts. */
export async function saveCreatorAiSettings(userId: string, userName: string | null | undefined, body: unknown) {
  const validation = validateAiSettings(body);
  if (!validation.valid || !validation.data) return { ok: false as const, error: validation.error };

  const existingProfile = await prisma.profile.findUnique({ where: { userId }, select: { aiPreferences: true } });
  const prevRaw = existingProfile?.aiPreferences && typeof existingProfile.aiPreferences === "object" ? (existingProfile.aiPreferences as Record<string, unknown>) : {};
  const prev = parseAiPrefs(existingProfile?.aiPreferences);
  const updated: StoredAiPrefs = { ...prevRaw, ...validation.data, totalGenerations: prev.totalGenerations };

  await prisma.profile.upsert({
    where: { userId },
    create: { userId, displayName: userName || "Creator", aiPreferences: updated as object },
    update: { aiPreferences: updated as object },
  });
  return { ok: true as const, data: updated };
}
