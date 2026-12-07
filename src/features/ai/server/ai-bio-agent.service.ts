import { prisma } from "@/shared/db";
import { getCreatorQuotaEntitlements } from "@/features/subscriptions/server";
import { resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";
import {
  QueryBioAgentInput,
  BioAgentResponse,
  BioAgentActionCard,
} from "../types/ai-bio-agent.types";

export function detectUserIntent(msg: string): "APPOINTMENT" | "PRODUCT" | "LINK" | "ABOUT" | "GENERAL" {
  const text = msg
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه");

  if (/حجز|استشاره|موعد|جلسه|لقاء|تقويم|call|book|consultation|appointment|schedule|calendar/.test(text)) {
    return "APPOINTMENT";
  }
  if (/شراء|سعر|منتج|متجر|دفع|تقسيط|كتاب|دوره|ملف|قالب|buy|product|course|book|store|price/.test(text)) {
    return "PRODUCT";
  }
  if (/من انت|عنك|نفسك|سيره|نبذه|خبره|who|about/.test(text)) {
    return "ABOUT";
  }
  if (/رابط|موقع|تواصل|قناه|حساب|يوتيوب|تويتر|link|social|twitter|instagram|channel|youtube/.test(text)) {
    return "LINK";
  }
  return "GENERAL";
}

export async function processBioAgentQuery(
  input: QueryBioAgentInput
): Promise<BioAgentResponse & { blocked?: boolean }> {
  const locale = resolveMailLocale(input.locale);
  const copy = getAiCopilotCopy(locale);
  const cleanUsername = input.username.toLowerCase().trim();
  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    include: {
      profile: true,
      consultations: { where: { isActive: true }, take: 4 },
      links: { where: { isActive: true }, take: 6 },
    },
  });

  if (!user || user.isSuspended || user.isDeleted === true || !user.profile || user.profile.isPublished === false) {
    return {
      reply: copy.agentUnavailable,
      intent: "GENERAL",
      actions: [],
      blocked: true,
    };
  }

  const subApi = (prisma as { userSubscription?: { findUnique?: unknown } }).userSubscription;
  if (typeof subApi?.findUnique === "function" && user.role !== "ADMIN") {
    const quotas = await getCreatorQuotaEntitlements(user.id);
    if (!quotas.allowAiCopilot) {
      return {
        reply: copy.agentPaidOnly,
        intent: "GENERAL",
        actions: [],
        blocked: true,
      };
    }
  }

  // Also query active products
  const products = await prisma.digitalProduct.findMany({
    where: { creatorId: user.id, isActive: true },
    take: 4,
  });

  const intent = detectUserIntent(input.message);
  const actions: BioAgentActionCard[] = [];
  const displayName = user.profile.displayName || user.username;
  let reply = "";

  if (intent === "APPOINTMENT" && user.consultations.length > 0) {
    const topService = user.consultations[0];
    actions.push({
      type: "APPOINTMENT",
      id: topService.id,
      title: topService.title,
      subtitle: `${topService.durationMinutes} ${copy.agentMinuteSuffix}`,
      price: topService.price,
      currency: topService.currency,
      url: `/${user.username}?service=${topService.id}`,
    });
  } else if (intent === "PRODUCT" && products.length > 0) {
    const topProduct = products[0];
    actions.push({
      type: "PRODUCT",
      id: topProduct.id,
      title: topProduct.title,
      subtitle: topProduct.description || copy.agentProductDesc,
      price: topProduct.price,
      currency: topProduct.currency,
      url: `/${user.username}?product=${topProduct.id}`,
    });
  } else if (intent === "LINK" && user.links.length > 0) {
    const topLink = user.links[0];
    actions.push({
      type: "LINK",
      id: topLink.id,
      title: topLink.title,
      url: topLink.url,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const historyText = (input.history || [])
        .slice(-6)
        .map((m) => `${m.role === "user" ? "Visitor" : "Assistant"}: ${m.content}`)
        .join("\n");
      const langWord = locale === "fr" ? "French" : locale === "en" ? "English" : "Arabic";
      const prompt = `You are the AI bio assistant for "${displayName}" (@${user.username}). Bio: ${user.profile.bio || "Creator"}.
Products: ${products.map((p) => `${p.title} (${p.price} ${p.currency})`).join(", ") || "None"}.
Consultations: ${user.consultations.map((c) => `${c.title} (${c.price} ${c.currency}, ${c.durationMinutes}m)`).join(", ") || "None"}.
History:\n${historyText || "Start"}
Visitor question: "${input.message}"
Answer in ${langWord} politely and concisely (2-3 sentences max) using only real details above.`;
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (gRes.ok) {
        const data = await gRes.json();
        const llmReply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (llmReply) {
          return { reply: llmReply, intent, actions };
        }
      }
    } catch {
      // Fallback cleanly to deterministic replies
    }
  }

  if (intent === "APPOINTMENT") {
    reply = user.consultations.length > 0
      ? copy.agentReplies.appointmentHit(displayName, user.consultations[0].title)
      : copy.agentReplies.appointmentMiss;
  } else if (intent === "PRODUCT") {
    reply = products.length > 0
      ? copy.agentReplies.productHit(displayName, products[0].title)
      : copy.agentReplies.productMiss;
  } else if (intent === "ABOUT") {
    reply = copy.agentReplies.about(displayName, user.profile.bio);
  } else if (intent === "LINK") {
    reply = user.links.length > 0
      ? copy.agentReplies.linkHit(displayName, user.links[0].title)
      : copy.agentReplies.linkMiss;
  } else {
    reply = copy.agentReplies.welcome(displayName);
  }

  return { reply, intent, actions };
}
