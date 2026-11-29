import { prisma } from "@/shared/db";
import {
  GenerateBlueprintInput,
  ProductBlueprintDTO,
  PublishAiProductInput,
  PublishedProductResult,
} from "../types/ai-product-copilot.types";
import { synthesizePdfDocument } from "./pdf-synthesizer";

export async function generateProductBlueprint(
  input: GenerateBlueprintInput
): Promise<ProductBlueprintDTO> {
  const cleanTopic = input.topic.trim();
  if (!cleanTopic) {
    throw new Error("عنوان أو موضوع المنتج الرقمي مطلوب");
  }

  const audience = input.targetAudience?.trim() || "المهتمون والراغبون في تطوير مهاراتهم العملية";
  const title = cleanTopic.startsWith("دليل") || cleanTopic.startsWith("كتاب")
    ? cleanTopic
    : `دليل ${cleanTopic} الشامل 2026`;

  const chapters = [
    {
      chapterNumber: 1,
      title: `مقدمة وأساسيات ${cleanTopic}`,
      summary: `تأسيس المفاهيم المحورية والتعريف بالفرص المتاحة وأهمية ${cleanTopic} في السوق الحالي.`,
      keyTakeaways: ["فهم الإطار النظري", "أبرز التحديات الشائعة", "المصطلحات الأساسية"],
      contentMarkdown: `# الفصل الأول: مقدمة وأساسيات\n\nيستعرض هذا الفصل الركائز الأساسية التي يحتاجها كل مبتدئ ومحترف في ${cleanTopic}.`,
    },
    {
      chapterNumber: 2,
      title: `الاستراتيجيات المتقدمة وخطوات التنفيذ`,
      summary: `خارطة طريق تنفيذية بالأدوات والخطوات العملية لتحقيق أقصى عائد في ${cleanTopic}.`,
      keyTakeaways: ["أفضل الممارسات الميدانية", "أدوات الأتمتة الموصى بها", "أخطاء يجب تفاديها"],
      contentMarkdown: `# الفصل الثاني: الاستراتيجيات العملية\n\nخطوات قابلة للتطبيق خطوة بخطوة للانطلاق العملي والنتائج السريعة.`,
    },
    {
      chapterNumber: 3,
      title: `نماذج العمل ودراسات الحالة الواقعية`,
      summary: `تحليل سيناريوهات تطبيقية ونماذج سريعة جاهزة لإعادة الاستخدام الفوري.`,
      keyTakeaways: ["قوالب عمل جاهزة", "تحليل دراسة حالة ناجحة", "مؤشرات قياس الأداء"],
      contentMarkdown: `# الفصل الثالث: نماذج وقوالب العمل\n\nأمثلة عملية واقعية تضمن سرعة التطبيق ووضوح الرؤية.`,
    },
  ];

  return {
    title,
    subtitle: `دليلك العملي المتكامل لاحتراف ${cleanTopic} وتحقيق نتائج ملموسة`,
    description: `كتاب ودليل رقمي تطبيقي يغطي أهم استراتيجيات وأدوات ${cleanTopic} خطوة بخطوة مع قوالب جاهزة للتنفيذ الفوري.`,
    targetAudience: audience,
    suggestedPrice: 149.0,
    currency: "SAR",
    chapters,
    marketingCopy: {
      headline: `احصل على دليلك الشامل في ${cleanTopic} الآن وانطلق بنتائج مثبتة`,
      highlights: [
        "فصول تطبيقية خطوة بخطوة دون حشو نظري",
        "قوالب عمل واستراتيجيات جاهزة للتنفيذ فوراً",
        "تحميل رقمي فوري وقراءة متاحة على جميع الأجهزة",
      ],
      callToAction: "اشترِ الدليل وحمّله فوراً",
    },
  };
}

export async function publishAiProductDirectly(
  input: PublishAiProductInput
): Promise<PublishedProductResult> {
  const creator = await prisma.user.findUnique({
    where: { id: input.creatorId },
    select: { id: true, username: true },
  });
  if (!creator) {
    throw new Error("صانع المحتوى غير موجود");
  }

  const pdfBuffer = synthesizePdfDocument(input.blueprint);
  const base64Data = pdfBuffer.toString("base64");
  const dataUri = `data:application/pdf;base64,${base64Data}`;

  const price = input.customPrice !== undefined && input.customPrice > 0
    ? input.customPrice
    : input.blueprint.suggestedPrice;

  const product = await prisma.digitalProduct.create({
    data: {
      creatorId: creator.id,
      title: input.blueprint.title,
      description: input.blueprint.description,
      price,
      currency: input.blueprint.currency || "SAR",
      productType: "DIGITAL",
      fileUrl: dataUri,
      isActive: true,
      isScarcityActive: true,
      stockLimit: 50,
    },
  });

  return {
    productId: product.id,
    title: product.title,
    price: product.price,
    currency: product.currency,
    fileUrl: product.fileUrl || "",
    salesUrl: `https://anlinks.dev/${creator.username}?product=${product.id}`,
  };
}
