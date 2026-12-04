export const ALLOWED_AI_TONES = [
  "professional",
  "creative",
  "direct",
  "technical",
] as const;

export type AiTone = (typeof ALLOWED_AI_TONES)[number];

export interface AiSettingsInput {
  tone: AiTone;
  niche: string;
  autoSuggestTitle: boolean;
}

export function validateAiSettings(input: unknown): {
  valid: boolean;
  data?: AiSettingsInput;
  error?: string;
} {
  if (!input || typeof input !== "object") {
    return { valid: false, error: "البيانات المدخلة غير صحيحة" };
  }

  const record = input as Record<string, unknown>;
  const tone: AiTone | null =
    typeof record.tone === "string" && (ALLOWED_AI_TONES as readonly string[]).includes(record.tone)
      ? (record.tone as AiTone)
      : record.tone === undefined
      ? "professional"
      : null;

  if (!tone) {
    return { valid: false, error: "نبرة الذكاء الاصطناعي المحددة غير مدعومة" };
  }

  const rawNiche = typeof record.niche === "string" ? record.niche.trim() : "";
  const niche = rawNiche || "صانع محتوى محترف";

  if (niche.length > 80) {
    return { valid: false, error: "المجال أو التخصص يجب ألا يتجاوز 80 حرفاً" };
  }

  const autoSuggestTitle =
    typeof record.autoSuggestTitle === "boolean" ? record.autoSuggestTitle : true;

  return {
    valid: true,
    data: {
      tone,
      niche,
      autoSuggestTitle,
    },
  };
}
