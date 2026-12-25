import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";
import { publishAiProductDirectly, generateProductBlueprint } from "./ai-product-copilot.service";
import { hasAiProductQuotaAllowance } from "./ai-copilot-exec.service";
import { recordAiUsage } from "./ai-copilot.service";
import type { GenerateBlueprintInput } from "../types/ai-product-copilot.types";

type CommerceExtraApiCopy = ReturnType<typeof getCommerceExtraApiCopy>;

export interface AiGenerateBody {
  action?: string;
  blueprint?: Record<string, unknown>;
  customPrice?: unknown;
  topic?: unknown;
  targetAudience?: string;
  category?: string;
  tone?: string;
  language?: string;
  [key: string]: unknown;
}

export interface AiGenerateOutcome {
  status: number;
  payload: unknown;
}

/** Check quota, then either publish a supplied blueprint or generate + meter a product blueprint. */
export async function generateProductForCreator(params: {
  userId: string;
  role?: string | null;
  body: AiGenerateBody;
  reqLocale: Locale;
  t: CommerceExtraApiCopy;
}): Promise<AiGenerateOutcome> {
  const { userId, role, body, reqLocale, t } = params;
  if (!(await hasAiProductQuotaAllowance(userId, role))) {
    return { status: 403, payload: { success: false, error: t.aiPlanQuotaErr } };
  }

  if (body.action === "publish") {
    const bp = body.blueprint;
    if (!bp || typeof bp.title !== "string" || !bp.title.trim() || !Array.isArray(bp.chapters) || bp.chapters.length === 0) {
      return { status: 400, payload: { success: false, error: t.aiBlueprintInvalid } };
    }
    const rawPrice = body.customPrice !== undefined ? Number(body.customPrice) : Number(bp.suggestedPrice);
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      return { status: 400, payload: { success: false, error: t.aiPricePositive } };
    }
    const published = await publishAiProductDirectly({
      creatorId: userId,
      blueprint: bp as unknown as Parameters<typeof publishAiProductDirectly>[0]["blueprint"],
      customPrice: rawPrice,
    });
    return { status: 201, payload: { success: true, product: published } };
  }

  if (!body.topic || typeof body.topic !== "string") {
    return { status: 400, payload: { success: false, error: t.aiTopicReq } };
  }

  const blueprint = await generateProductBlueprint({
    topic: body.topic,
    targetAudience: body.targetAudience,
    category: body.category,
    tone: body.tone as GenerateBlueprintInput["tone"],
    language: (body.language || reqLocale) as GenerateBlueprintInput["language"],
  });
  await recordAiUsage(userId, 650);
  return { status: 200, payload: { success: true, blueprint } };
}
