import dns from "node:dns/promises";
import net from "node:net";
import { isPrivateOrLocalIp, validateWebhookUrl } from "@/shared/lib/webhook-url.server";

export { isPrivateOrLocalIp, validateWebhookUrl };

export async function assertSafeWebhookUrl(
  urlStr: string
): Promise<{ ok: boolean; error?: string }> {
  if (!validateWebhookUrl(urlStr)) {
    return {
      ok: false,
      error: "يجب تقديم رابط ويب صالح وآمن (غير محلي أو خاص)",
    };
  }
  try {
    const parsed = new URL(urlStr);
    const cleanHost = parsed.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(cleanHost)) {
      return isPrivateOrLocalIp(cleanHost)
        ? { ok: false, error: "محظور الاتصال بعناوين IP خاصة أو داخلية" }
        : { ok: true };
    }
    const resolved = await dns.lookup(cleanHost, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrLocalIp(entry.address))) {
      return {
        ok: false,
        error: "اسم النطاق يوجّه إلى عنوان شبكة داخلية أو محجوبة",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "تعذر التحقق من عنوان DNS الخاص بالرابط الخارجي",
    };
  }
}

export interface WebhookEndpointValidationResult {
  isValid: boolean;
  error?: string;
}

export function validateWebhookEndpointInput(input: {
  url: string;
  events: string[];
}): WebhookEndpointValidationResult {
  if (!input.url || !validateWebhookUrl(input.url)) {
    return {
      isValid: false,
      error: "يجب تقديم رابط ويب صالح وآمن (غير محلي أو خاص)",
    };
  }

  if (!Array.isArray(input.events) || input.events.length === 0) {
    return {
      isValid: false,
      error: "يجب تحديد حدث واحد على الأقل",
    };
  }

  return { isValid: true };
}
