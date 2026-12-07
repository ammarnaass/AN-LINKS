import { Locale } from "@/shared/i18n/types/i18n.types";
import { ProductBlueprintDTO } from "../types/ai-product-copilot.types";

export function buildDeterministicBlueprintByLocale(
  cleanTopic: string,
  audience: string,
  locale: Locale
): ProductBlueprintDTO {
  if (locale === "en") {
    return {
      title: `Complete Guide to ${cleanTopic} (2026)`,
      subtitle: `A practical step-by-step playbook for mastering ${cleanTopic}`,
      description: `Actionable digital guide covering key strategies, workflows, and ready-to-use templates for ${cleanTopic}.`,
      targetAudience: audience,
      suggestedPrice: 149.0,
      currency: "SAR",
      chapters: [
        {
          chapterNumber: 1,
          title: `Foundations of ${cleanTopic}`,
          summary: `Core concepts, landscape overview, and key opportunities in ${cleanTopic}.`,
          keyTakeaways: ["Core principles", "Common pitfalls", "Essential terminology"],
          contentMarkdown: `# Chapter 1: Foundations\n\nThis chapter establishes the essential building blocks required to execute effectively in ${cleanTopic}.`,
        },
        {
          chapterNumber: 2,
          title: `Execution Strategies & Workflows`,
          summary: `Hands-on implementation roadmap with tools and repeatable workflows for ${cleanTopic}.`,
          keyTakeaways: ["Proven frameworks", "Automation stack", "Mistakes to avoid"],
          contentMarkdown: `# Chapter 2: Practical Strategies\n\nStep-by-step workflows built for rapid execution and measurable outcomes.`,
        },
        {
          chapterNumber: 3,
          title: `Templates & Real Case Studies`,
          summary: `Applied walkthroughs, checklists, and reusable templates for ${cleanTopic}.`,
          keyTakeaways: ["Ready-to-use templates", "Case study breakdown", "Performance KPIs"],
          contentMarkdown: `# Chapter 3: Templates & Case Studies\n\nReal-world examples and practical checklists for immediate results.`,
        },
      ],
      marketingCopy: {
        headline: `Master ${cleanTopic} faster with proven frameworks and templates`,
        highlights: [
          "Practical step-by-step chapters without fluff",
          "Ready-to-use templates and execution workflows",
          "Instant digital download across all devices",
        ],
        callToAction: "Get the Guide & Download Now",
      },
    };
  }

  if (locale === "fr") {
    return {
      title: `Guide Complet : ${cleanTopic} (2026)`,
      subtitle: `Votre méthode pratique pas à pas pour maîtriser ${cleanTopic}`,
      description: `Guide numérique opérationnel couvrant les stratégies clés et modèles prêts à l'emploi pour ${cleanTopic}.`,
      targetAudience: audience,
      suggestedPrice: 149.0,
      currency: "SAR",
      chapters: [
        {
          chapterNumber: 1,
          title: `Bases et fondamentaux : ${cleanTopic}`,
          summary: `Concepts essentiels, vue d'ensemble et opportunités dans ${cleanTopic}.`,
          keyTakeaways: ["Principes clés", "Erreurs courantes", "Vocabulaire essentiel"],
          contentMarkdown: `# Chapitre 1 : Fondamentaux\n\nCe chapitre pose les bases indispensables pour réussir dans ${cleanTopic}.`,
        },
        {
          chapterNumber: 2,
          title: `Stratégies avancées et mise en œuvre`,
          summary: `Plan d'action concret, outils et automatisations recommandés pour ${cleanTopic}.`,
          keyTakeaways: ["Méthodes éprouvées", "Outils pratiques", "Pièges à éviter"],
          contentMarkdown: `# Chapitre 2 : Mise en œuvre\n\nDes étapes concrètes applicables immédiatement.`,
        },
        {
          chapterNumber: 3,
          title: `Modèles et études de cas réelles`,
          summary: `Exemples appliqués, listes de contrôle et modèles réutilisables.`,
          keyTakeaways: ["Modèles prêts à l'emploi", "Analyse de cas concret", "Indicateurs de suivi"],
          contentMarkdown: `# Chapitre 3 : Modèles et études de cas\n\nCas pratiques prêts à déployer dès aujourd'hui.`,
        },
      ],
      marketingCopy: {
        headline: `Maîtrisez ${cleanTopic} avec des modèles prêts à l'emploi`,
        highlights: [
          "Chapitres pratiques sans contenu superflu",
          "Modèles et méthodes directement applicables",
          "Téléchargement numérique immédiat sur tout appareil",
        ],
        callToAction: "Télécharger le guide maintenant",
      },
    };
  }

  const title = cleanTopic.startsWith("دليل") || cleanTopic.startsWith("كتاب")
    ? cleanTopic
    : `دليل ${cleanTopic} الشامل 2026`;

  return {
    title,
    subtitle: `دليلك العملي المتكامل لاحتراف ${cleanTopic} وتحقيق نتائج ملموسة`,
    description: `كتاب ودليل رقمي تطبيقي يغطي أهم استراتيجيات وأدوات ${cleanTopic} خطوة بخطوة مع قوالب جاهزة للتنفيذ الفوري.`,
    targetAudience: audience,
    suggestedPrice: 149.0,
    currency: "SAR",
    chapters: [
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
    ],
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
