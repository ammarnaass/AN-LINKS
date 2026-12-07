import { prisma } from "@/shared/db";
import { getCreatorQuotaEntitlements } from "@/features/subscriptions/server";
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
      reply: "عذراً، هذا الحساب غير متاح حالياً.",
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
        reply: "المساعد الذكي لهذه الصفحة متاح حصراً في الباقات المدفوعة.",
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
      subtitle: `${topService.durationMinutes} دقيقة`,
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
      subtitle: topProduct.description || "منتج رقمي متاح للتحميل الفوري",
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
        .map((m) => `${m.role === "user" ? "الزائر" : "المساعد"}: ${m.content}`)
        .join("\n");
      const prompt = `أنت المساعد الذكي لصفحة "${displayName}" (@${user.username}). النبذة: ${user.profile.bio || "صانع محتوى"}.
المنتجات المتاحة: ${products.map((p) => `${p.title} (${p.price} ${p.currency})`).join("، ") || "لا يوجد"}.
الاستشارات المتاحة: ${user.consultations.map((c) => `${c.title} (${c.price} ${c.currency}, ${c.durationMinutes}د)`).join("، ") || "لا يوجد"}.
سجل المحادثة السابق:\n${historyText || "بداية المحادثة"}
سؤال الزائر الحالي: "${input.message}"
أجب بالعربية بأسلوب ودود ومختصر (2-3 جمل فقط) واستند للبيانات الحقيقية أعلاه.`;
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
      ? `يسعدني مساعدتك! يمكنك حجز جلسة استشارة مباشرة مع ${displayName} (${user.consultations[0].title}) في الموعد الذي يناسبك عبر الزر أدناه:`
      : `حالياً لا توجد باقات استشارات نشطة، ولكن يمكنك متابعة الروابط أو إرسال استفسارك مباشرة عبر النشرة البريدية.`;
  } else if (intent === "PRODUCT") {
    reply = products.length > 0
      ? `يتوفر لدى ${displayName} منتجات رقمية وقوالب متميزة مثل "${products[0].title}". يمكنك الاطلاع عليها وإتمام الطلب فورياً:`
      : `لا توجد منتجات رقمية معروضة للبيع حالياً، ترقب التحديثات القادمة!`;
  } else if (intent === "ABOUT") {
    reply = `${displayName}: ${user.profile.bio || "صانع محتوى وخبير في مجاله"}.\nيسعدني استقبال استفساراتك واقتراح الأنسب لك من الخدمات والروابط المتاحة.`;
  } else if (intent === "LINK") {
    reply = user.links.length > 0
      ? `يمكنك زيارة أبرز الروابط الرسمية لـ ${displayName} مثل: ${user.links[0].title}`
      : `يمكنك تصفح الروابط المتاحة في الصفحة أعلاه.`;
  } else {
    reply = `أهلاً بك! أنا المساعد الذكي الخاص بـ ${displayName}. يمكنك سؤالي عن حجز الاستشارات، المنتجات الرقمية، أو نبذة عن الخبرات والخدمات المتاحة. كيف يمكنني خدمتك اليوم؟`;
  }

  return { reply, intent, actions };
}
