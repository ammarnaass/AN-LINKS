import { prisma } from "@/shared/db";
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
): Promise<BioAgentResponse> {
  const cleanUsername = input.username.toLowerCase().trim();
  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    include: {
      profile: true,
      consultations: { where: { isActive: true }, take: 4 },
      links: { where: { isActive: true }, take: 6 },
    },
  });

  if (!user || user.isSuspended || !user.profile) {
    return {
      reply: "عذراً، هذا الحساب غير متاح حالياً.",
      intent: "GENERAL",
      actions: [],
    };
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

  if (intent === "APPOINTMENT") {
    if (user.consultations.length > 0) {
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
      reply = `يسعدني مساعدتك! يمكنك حجز جلسة استشارة مباشرة مع ${displayName} (${topService.title}) في الموعد الذي يناسبك عبر الزر أدناه:`;
    } else {
      reply = `حالياً لا توجد باقات استشارات نشطة، ولكن يمكنك متابعة الروابط أو إرسال استفسارك مباشرة عبر النشرة البريدية.`;
    }
  } else if (intent === "PRODUCT") {
    if (products.length > 0) {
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
      reply = `يتوفر لدى ${displayName} منتجات رقمية وقوالب متميزة مثل "${topProduct.title}". يمكنك الاطلاع عليها وإتمام الطلب فورياً:`;
    } else {
      reply = `لا توجد منتجات رقمية معروضة للبيع حالياً، ترقب التحديثات القادمة!`;
    }
  } else if (intent === "ABOUT") {
    const bioText = user.profile.bio || "صانع محتوى وخبير في مجاله";
    reply = `${displayName}: ${bioText}.\nيسعدني استقبال استفساراتك واقتراح الأنسب لك من الخدمات والروابط المتاحة.`;
  } else if (intent === "LINK") {
    if (user.links.length > 0) {
      const topLink = user.links[0];
      actions.push({
        type: "LINK",
        id: topLink.id,
        title: topLink.title,
        url: topLink.url,
      });
      reply = `يمكنك زيارة أبرز الروابط الرسمية لـ ${displayName} مثل: ${topLink.title}`;
    } else {
      reply = `يمكنك تصفح الروابط المتاحة في الصفحة أعلاه.`;
    }
  } else {
    reply = `أهلاً بك! أنا المساعد الذكي الخاص بـ ${displayName}. يمكنك سؤالي عن حجز الاستشارات، المنتجات الرقمية، أو نبذة عن الخبرات والخدمات المتاحة. كيف يمكنني خدمتك اليوم؟`;
  }

  return {
    reply,
    intent,
    actions,
  };
}
