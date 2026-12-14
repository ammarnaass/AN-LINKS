import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  generateProductBlueprint,
  hasAiProductQuotaAllowance,
  publishAiProductDirectly,
  recordAiUsage,
} from "@/features/ai/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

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
    if (!(await hasAiProductQuotaAllowance(session.user.id, session.user.role))) {
      return NextResponse.json({ success: false, error: t.aiPlanQuotaErr }, { status: 403 });
    }

    if (body.action === "publish") {
      const bp = body.blueprint as Record<string, unknown> | undefined;
      if (!bp || typeof bp.title !== "string" || !bp.title.trim() || !Array.isArray(bp.chapters) || bp.chapters.length === 0) {
        return NextResponse.json({ success: false, error: t.aiBlueprintInvalid }, { status: 400 });
      }
      const rawPrice = body.customPrice !== undefined ? Number(body.customPrice) : Number(bp.suggestedPrice);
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
    return safeCaughtErrorResponse(err, t.aiGenErr, 400, "Products AI generate error", reqLocale);
  }
}
