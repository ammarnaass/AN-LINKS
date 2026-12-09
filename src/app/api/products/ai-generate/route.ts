import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { readAiPrefsAndCheckQuota, recordAiUsage } from "@/features/ai/ai-copilot.service";
import {
  generateProductBlueprint,
  publishAiProductDirectly,
} from "@/features/ai/server/ai-product-copilot.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

async function assertAiProductQuota(userId: string, t: ReturnType<typeof getCommerceExtraApiCopy>, role?: string | null) {
  if (role === "ADMIN") return null;
  const sub = await prisma.userSubscription.findFirst({
    where: { userId, status: { in: ["ACTIVE", "TRIAL"] } },
    include: { plan: { include: { quotas: true } } },
  });
  const planSlug = sub?.plan?.slug || "free";
  const quota = await readAiPrefsAndCheckQuota(userId, planSlug, role);
  if (sub?.plan?.quotas?.allowAiCopilot === false || !quota.allowed) {
    return NextResponse.json(
      { success: false, error: t.aiPlanQuotaErr },
      { status: 403 }
    );
  }
  return null;
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(reqLocale);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "products_ai_generate",
    { maxAttempts: 10, windowMs: 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));

    const quotaError = await assertAiProductQuota(session.user.id, t, session.user.role);
    if (quotaError) return quotaError;

    if (body.action === "publish") {
      const bp = body.blueprint as Record<string, unknown> | undefined;
      if (
        !bp ||
        typeof bp.title !== "string" ||
        !bp.title.trim() ||
        !Array.isArray(bp.chapters) ||
        bp.chapters.length === 0
      ) {
        return NextResponse.json({ success: false, error: t.aiBlueprintInvalid }, { status: 400 });
      }

      const rawPrice =
        body.customPrice !== undefined ? Number(body.customPrice) : Number(bp.suggestedPrice);
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
        return NextResponse.json({ success: false, error: t.aiPricePositive }, { status: 400 });
      }

      const published = await publishAiProductDirectly({
        creatorId: session.user.id,
        blueprint: bp as unknown as Parameters<typeof publishAiProductDirectly>[0]["blueprint"],
        customPrice: rawPrice,
      });

      return NextResponse.json({ success: true, product: published }, { status: 201 });
    }

    if (!body.topic || typeof body.topic !== "string") {
      return NextResponse.json({ success: false, error: t.aiTopicReq }, { status: 400 });
    }

    const blueprint = await generateProductBlueprint({
      topic: body.topic,
      targetAudience: body.targetAudience,
      category: body.category,
      tone: body.tone,
      language: body.language || reqLocale,
    });
    await recordAiUsage(session.user.id, 650);

    return NextResponse.json({ success: true, blueprint });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.aiGenErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
