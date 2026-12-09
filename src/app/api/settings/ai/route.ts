import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { validateAiSettings, AiSettingsInput } from "@/features/settings/validators/ai-settings.validator";
import { getActiveSubscription } from "@/features/settings/server/subscription.service";
import { resolveDailyAiLimit } from "@/features/ai/ai-copilot.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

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

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getSettingsApiCopy(locale);
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const [profile, sub] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: session.user.id },
        select: { aiPreferences: true },
      }),
      getActiveSubscription(session.user.id),
    ]);

    const current = parseAiPrefs(profile?.aiPreferences);
    const allowed = session.user.role === "ADMIN" || Boolean(sub.quotas.allowAiCopilot);

    return NextResponse.json({
      success: true,
      data: current,
      quota: {
        model: "Gemini 2.5 Flash",
        status: allowed ? "ACTIVE" : "LOCKED",
        allowed,
        tier: sub.plan.slug.toUpperCase(),
        planName: locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn,
        dailyUsed: current.dailyUsed ?? 0,
        dailyLimit: resolveDailyAiLimit(sub.plan.slug, session.user.role),
      },
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.aiFetchErr, 500, "Settings AI GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const validation = validateAiSettings(body);
    if (!validation.valid || !validation.data) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const existingProfile = await prisma.profile.findUnique({
      where: { userId: session.user.id },
      select: { aiPreferences: true },
    });
    const prevRaw =
      existingProfile?.aiPreferences && typeof existingProfile.aiPreferences === "object"
        ? (existingProfile.aiPreferences as Record<string, unknown>)
        : {};
    const prev = parseAiPrefs(existingProfile?.aiPreferences);
    const updated: StoredAiPrefs = {
      ...prevRaw,
      ...validation.data,
      totalGenerations: prev.totalGenerations,
    };

    await prisma.profile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        displayName: session.user.name || "Creator",
        aiPreferences: updated as object,
      },
      update: { aiPreferences: updated as object },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: t.aiSavedOk,
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.aiSaveErr, 500, "Settings AI POST error");
  }
}
