import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { ProductBlueprintDTO } from "@/features/ai";

export function runAiCopilotPrompt(payload: Record<string, unknown>) {
  return postJson<{
    success?: boolean;
    title?: string;
    suggestions?: string[];
    data?: { title?: string; bio?: string; options?: string[] };
    error?: string;
  }>("/api/ai/copilot", payload);
}

export function fetchAiSettings() {
  return fetchJson<{
    success?: boolean;
    data?: {
      tone?: string;
      niche?: string;
      autoSuggestTitle?: boolean;
      totalGenerations?: number;
    };
    quota?: {
      model?: string;
      allowed?: boolean;
      planName?: string;
      dailyUsed?: number;
      dailyLimit?: number;
    };
    error?: string;
  }>("/api/settings/ai");
}

export function saveAiSettings(payload: {
  tone: string;
  niche: string;
  autoSuggestTitle: boolean;
}) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/settings/ai",
    payload
  );
}

export function fetchWhatsAppSettings() {
  return fetchJson<{
    success?: boolean;
    whatsappAlertsEnabled?: boolean;
    configured?: boolean;
    error?: string;
  }>("/api/settings/whatsapp");
}

export function updateWhatsAppAlerts(whatsappAlertsEnabled: boolean) {
  return postJson<{
    success?: boolean;
    whatsappAlertsEnabled?: boolean;
    error?: string;
  }>("/api/settings/whatsapp", { whatsappAlertsEnabled }, "PUT");
}

export function generateAiProductBlueprint(topic: string, targetAudience: string) {
  return postJson<{ success?: boolean; blueprint?: ProductBlueprintDTO; error?: string }>(
    "/api/products/ai-generate",
    { topic, targetAudience }
  );
}

export function publishAiProductBlueprint(
  blueprint: ProductBlueprintDTO,
  customPrice: number
) {
  return postJson<{
    success?: boolean;
    product?: { productId: string; title: string; price: number; currency: string; fileUrl?: string };
    error?: string;
  }>("/api/products/ai-generate", { action: "publish", blueprint, customPrice });
}
