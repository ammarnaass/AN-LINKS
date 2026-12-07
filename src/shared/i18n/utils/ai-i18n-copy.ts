import { Locale } from "../types/i18n.types";

export function getAiCopilotCopy(locale: Locale) {
  return {
    ar: {
      authRequired: "يجب تسجيل الدخول لاستخدام الذكاء الاصطناعي",
      upgradeRequired: "ميزة مساعد الذكاء الاصطناعي مخصصة للباقات المدفوعة. يرجى الترقية للاستفادة منها.",
      dailyLimit: (limit: number) => `تم الوصول إلى الحد اليومي لاستخدام الذكاء الاصطناعي (${limit} طلب يومياً).`,
      unsupportedMode: "وضع غير مدعوم",
      serverError: "حدث خطأ أثناء معالجة الطلب",
      defaultNiche: "صناعة المحتوى والأعمال",
      bioSuggestions: (niche: string) => [
        `✨ شغوف بـ ${niche} | أشارككم أحدث التجارب والأفكار العملية لتحقيق نتائج استثنائية.`,
        `🚀 خبير ومستشار في ${niche} | أساعدك على بناء حضورك الرقمي وتطوير مهاراتك خطوة بخطوة.`,
        `💡 صانع محتوى في مجالات ${niche} | مرحباً بك في مساحتي، تصفح روابطي وأحدث مشروعاتي بالأسفل 👇`,
      ],
      linkDefaults: {
        generic: ["رابط جديد ومميز", "اضغط للاطلاع على التفاصيل الكاملة"],
        youtube: ["شاهد أحدث الفيديوهات على قناتي", "محتوى مرئي حصري ودروس أسبوعية"],
        instagram: ["تابع يومياتي وأحدث كواليسي", "ستوريات وتغطيات مباشرة"],
        twitter: ["حسابي الرسمي على منصة X", "نقاشات مهنية وتغريدات يومية"],
        tiktok: ["مقاطع قصيرة ومفيدة على تيك توك", "فيديوهات سريعة ونصائح دقيقة"],
        store: ["متجري الإلكتروني لطلب المنتجات", "شحن سريع وعروض وتخفيضات حصرية"],
        podcast: ["استمع إلى بودكاست أسبوعي ملهم", "حوارات مع رواد الأعمال والمتخصصين"],
      },
      agentUnavailable: "عذراً، هذا الحساب غير متاح حالياً.",
      agentPaidOnly: "المساعد الذكي لهذه الصفحة متاح حصراً في الباقات المدفوعة.",
      agentMinuteSuffix: "دقيقة",
      agentProductDesc: "منتج رقمي متاح للتحميل الفوري",
      agentEmptyMessage: "نص الرسالة مطلوب",
      agentReplies: {
        appointmentHit: (name: string, title: string) =>
          `يسعدني مساعدتك! يمكنك حجز جلسة استشارة مباشرة مع ${name} (${title}) في الموعد المناسب عبر الزر أدناه:`,
        appointmentMiss:
          "حالياً لا توجد باقات استشارات نشطة، ولكن يمكنك متابعة الروابط أو الاشتراك في النشرة البريدية.",
        productHit: (name: string, title: string) =>
          `يتوفر لدى ${name} منتجات رقمية مميزة مثل "${title}". يمكنك الاطلاع عليها والشراء فوراً:`,
        productMiss: "لا توجد منتجات رقمية معروضة للبيع حالياً، ترقب التحديثات القادمة!",
        about: (name: string, bio?: string | null) =>
          `${name}: ${bio || "صانع محتوى وخبير في مجاله"}.\nيسعدني استقبال استفساراتك واقتراح الأنسب لك.`,
        linkHit: (name: string, title: string) =>
          `يمكنك زيارة أبرز الروابط الرسمية لـ ${name} مثل: ${title}`,
        linkMiss: "يمكنك تصفح الروابط المتاحة في الصفحة أعلاه.",
        welcome: (name: string) =>
          `أهلاً بك! أنا المساعد الذكي الخاص بـ ${name}. يمكنك سؤالي عن حجز الاستشارات، المنتجات الرقمية، أو أبرز الروابط.`,
      },
    },
    en: {
      authRequired: "Sign in is required to use AI Copilot",
      upgradeRequired: "AI Copilot is available on paid plans. Please upgrade your account to unlock it.",
      dailyLimit: (limit: number) => `Daily AI usage limit reached (${limit} requests/day).`,
      unsupportedMode: "Unsupported copilot mode",
      serverError: "An error occurred while processing the AI request",
      defaultNiche: "Creator & Digital Business",
      bioSuggestions: (niche: string) => [
        `✨ Passionate about ${niche} | Sharing practical insights and tools to drive real results.`,
        `🚀 ${niche} specialist | Helping creators and teams grow their digital presence step by step.`,
        `💡 Creator in ${niche} | Welcome to my space — explore my links, store, and sessions below 👇`,
      ],
      linkDefaults: {
        generic: ["Featured Link", "Click to explore full details"],
        youtube: ["Watch my latest videos on YouTube", "Weekly tutorials and exclusive content"],
        instagram: ["Follow my daily updates on Instagram", "Behind-the-scenes stories and reels"],
        twitter: ["Connect with me on X", "Daily insights and industry threads"],
        tiktok: ["Short, actionable clips on TikTok", "Quick tips and creative highlights"],
        store: ["Visit my online store", "Instant digital access and exclusive offers"],
        podcast: ["Listen to my weekly podcast", "Conversations with founders and specialists"],
      },
      agentUnavailable: "Sorry, this creator page is currently unavailable.",
      agentPaidOnly: "The AI bio assistant for this page is available exclusively on paid plans.",
      agentMinuteSuffix: "min",
      agentProductDesc: "Digital product ready for instant download",
      agentEmptyMessage: "Message text is required",
      agentReplies: {
        appointmentHit: (name: string, title: string) =>
          `Happy to help! You can book a 1:1 session with ${name} (${title}) below:`,
        appointmentMiss: "There are no active consultation services right now, feel free to check the links or newsletter.",
        productHit: (name: string, title: string) =>
          `${name} offers featured digital products such as "${title}". Explore and purchase instantly below:`,
        productMiss: "No digital products are currently listed. Stay tuned for upcoming releases!",
        about: (name: string, bio?: string | null) =>
          `${name}: ${bio || "Creator and digital specialist"}.\nAsk me anything about available sessions, products, or links.`,
        linkHit: (name: string, title: string) => `You can visit featured links from ${name}, including: ${title}`,
        linkMiss: "Feel free to browse the links displayed on this page.",
        welcome: (name: string) =>
          `Hi! I'm ${name}'s AI assistant. Ask me about booking consultations, digital products, or featured links.`,
      },
    },
    fr: {
      authRequired: "Connexion requise pour utiliser l'assistant IA",
      upgradeRequired: "L'assistant IA est réservé aux formules payantes. Passez à une offre supérieure.",
      dailyLimit: (limit: number) => `Limite quotidienne d'IA atteinte (${limit} requêtes/jour).`,
      unsupportedMode: "Mode non pris en charge",
      serverError: "Une erreur est survenue lors du traitement de la requête",
      defaultNiche: "Création de contenu et business digital",
      bioSuggestions: (niche: string) => [
        `✨ Passionné par ${niche} | Je partage des méthodes concrètes et outils pratiques.`,
        `🚀 Spécialiste en ${niche} | J'aide les créateurs à développer leur présence en ligne.`,
        `💡 Créateur dans le domaine ${niche} | Bienvenue sur ma page — découvrez mes liens et produits ci-dessous 👇`,
      ],
      linkDefaults: {
        generic: ["Nouveau lien", "Cliquez pour découvrir les détails"],
        youtube: ["Regardez mes dernières vidéos YouTube", "Tutoriels hebdomadaires et contenu exclusif"],
        instagram: ["Suivez mon quotidien sur Instagram", "Stories et coulisses en direct"],
        twitter: ["Suivez-moi sur X", "Analyses et discussions quotidiennes"],
        tiktok: ["Vidéos courtes sur TikTok", "Astuces rapides et conseils pratiques"],
        store: ["Visiter ma boutique", "Accès numérique immédiat et offres exclusives"],
        podcast: ["Écouter mon podcast hebdomadaire", "Échanges avec des créateurs et experts"],
      },
      agentUnavailable: "Désolé, cette page créateur n'est pas disponible actuellement.",
      agentPaidOnly: "L'assistant IA de cette page est réservé aux offres payantes.",
      agentMinuteSuffix: "min",
      agentProductDesc: "Produit numérique prêt pour téléchargement immédiat",
      agentEmptyMessage: "Le texte du message est requis",
      agentReplies: {
        appointmentHit: (name: string, title: string) =>
          `Avec plaisir ! Vous pouvez réserver une séance avec ${name} (${title}) ci-dessous :`,
        appointmentMiss: "Aucune consultation n'est active actuellement ; consultez les liens ou la newsletter.",
        productHit: (name: string, title: string) =>
          `${name} propose des produits numériques comme "${title}". Découvrez-les ci-dessous :`,
        productMiss: "Aucun produit numérique n'est disponible pour le moment.",
        about: (name: string, bio?: string | null) =>
          `${name} : ${bio || "Créateur et spécialiste digital"}.\nPosez-moi vos questions sur les services, produits ou liens.`,
        linkHit: (name: string, title: string) => `Voici l'un des liens principaux de ${name} : ${title}`,
        linkMiss: "Vous pouvez parcourir les liens affichés sur cette page.",
        welcome: (name: string) =>
          `Bonjour ! Je suis l'assistant IA de ${name}. Demandez-moi des infos sur les rendez-vous, produits ou liens.`,
      },
    },
  }[locale];
}
