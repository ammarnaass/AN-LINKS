import { prisma } from "@/shared/db";
import { sanitizeHttpUrl } from "@/shared/lib/html-escape";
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

export async function getCreatorNewsletterSettings(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      displayName: true, accentColor: true, newsletterEnabled: true, newsletterTitle: true,
      newsletterSubtitle: true, newsletterButtonText: true, welcomeSubject: true, welcomeBody: true, welcomeGiftUrl: true,
    },
  });
  return {
    newsletterEnabled: profile?.newsletterEnabled !== false,
    newsletterTitle: profile?.newsletterTitle || "",
    newsletterSubtitle: profile?.newsletterSubtitle || "",
    newsletterButtonText: profile?.newsletterButtonText || "",
    welcomeSubject: profile?.welcomeSubject || "",
    welcomeBody: profile?.welcomeBody || "",
    welcomeGiftUrl: profile?.welcomeGiftUrl || "",
    displayName: profile?.displayName || "",
    accentColor: profile?.accentColor || "#3B82F6",
  };
}

export async function updateCreatorNewsletterSettings(userId: string, body: Record<string, unknown>) {
  const data: Record<string, unknown> = {};
  if (typeof body.newsletterEnabled === "boolean") data.newsletterEnabled = body.newsletterEnabled;
  for (const k of ["newsletterTitle", "newsletterSubtitle", "newsletterButtonText", "welcomeSubject", "welcomeBody"] as const) {
    if (body[k] !== undefined) data[k] = typeof body[k] === "string" ? body[k].trim() || null : null;
  }
  if (body.welcomeGiftUrl !== undefined) {
    const rawUrl = typeof body.welcomeGiftUrl === "string" ? body.welcomeGiftUrl.trim() : "";
    data.welcomeGiftUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : null;
  }
  return prisma.profile.update({
    where: { userId },
    data,
    select: {
      newsletterEnabled: true, newsletterTitle: true, newsletterSubtitle: true, newsletterButtonText: true,
      welcomeSubject: true, welcomeBody: true, welcomeGiftUrl: true,
    },
  });
}

export async function getCreatorTaxVat(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { vatNumber: true } });
  return profile?.vatNumber || "";
}

export async function updateCreatorTaxVat(userId: string, userName: string | null | undefined, vatNumber: string | null) {
  const updated = await prisma.profile.upsert({
    where: { userId },
    create: { userId, displayName: userName || "Creator", vatNumber },
    update: { vatNumber },
    select: { vatNumber: true },
  });
  return updated.vatNumber || "";
}

export async function getCreatorWhatsappStatus(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { whatsappAlertsEnabled: true } });
  return profile?.whatsappAlertsEnabled ?? false;
}

export async function updateCreatorWhatsappStatus(userId: string, userName: string | null | undefined, enabled: boolean) {
  const updated = await prisma.profile.upsert({
    where: { userId },
    create: { userId, displayName: userName || "Creator", whatsappAlertsEnabled: enabled },
    update: { whatsappAlertsEnabled: enabled },
    select: { whatsappAlertsEnabled: true },
  });
  return updated.whatsappAlertsEnabled;
}
