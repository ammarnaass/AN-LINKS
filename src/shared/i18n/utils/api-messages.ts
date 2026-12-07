import { Locale } from "../types/i18n.types";
import { normalizeLocale } from "./direction";
import { resolveClientBrowserLocale } from "./public-html-locale";

export function resolveLocaleArg(locale?: Locale | string | null): Locale {
  if (locale) return normalizeLocale(locale);
  if (typeof document !== "undefined") return resolveClientBrowserLocale();
  return "ar";
}

export function getLinkValidatorCopy(locale: Locale) {
  return {
    ar: {
      headerRequired: "عنوان القسم مطلوب",
      titleRequired: "عنوان الرابط مطلوب",
      titleMax: "يجب ألا يتجاوز عنوان الرابط 100 حرف",
      invalidUrl: "الرابط غير صالح",
      invalidYoutube: "رابط فيديو يوتيوب غير صالح للتضمين",
      invalidSpotify: "رابط سبوتيفاي غير صالح للتضمين",
    },
    en: {
      headerRequired: "Section title is required",
      titleRequired: "Link title is required",
      titleMax: "Link title must not exceed 100 characters",
      invalidUrl: "Invalid URL",
      invalidYoutube: "Invalid YouTube video URL for embed",
      invalidSpotify: "Invalid Spotify URL for embed",
    },
    fr: {
      headerRequired: "Le titre de section est requis",
      titleRequired: "Le titre du lien est requis",
      titleMax: "Le titre ne doit pas dépasser 100 caractères",
      invalidUrl: "Lien invalide",
      invalidYoutube: "URL vidéo YouTube invalide pour l'intégration",
      invalidSpotify: "URL Spotify invalide pour l'intégration",
    },
  }[locale];
}

export function getReportValidatorCopy(locale: Locale) {
  return {
    ar: { usernameRequired: "اسم المستخدم مطلوب", reasonRequired: "سبب البلاغ مطلوب", invalidCategory: "فئة البلاغ غير صالحة", detailsMax: "يجب ألا تتجاوز تفاصيل البلاغ 500 حرف" },
    en: { usernameRequired: "Username is required", reasonRequired: "Report reason is required", invalidCategory: "Invalid report category", detailsMax: "Report details must not exceed 500 characters" },
    fr: { usernameRequired: "Le nom d'utilisateur est requis", reasonRequired: "Le motif du signalement est requis", invalidCategory: "Catégorie de signalement invalide", detailsMax: "Les détails ne doivent pas dépasser 500 caractères" },
  }[locale];
}

export function getCsvExportCopy(locale: Locale) {
  return {
    ar: { unauthorized: "غير مصرح", userNotFound: "المستخدم غير موجود", exportFailed: "فشل تصدير التحليلات", viewsHeader: "التاريخ,مشاهدات الصفحة", linksHeader: "عنوان الرابط,الرابط,إجمالي النقرات,الحالة", active: "نشط", hidden: "مخفي" },
    en: { unauthorized: "Unauthorized", userNotFound: "User not found", exportFailed: "Failed to export analytics", viewsHeader: "Date,Profile Views", linksHeader: "Link Title,URL,Total Clicks,Status", active: "Active", hidden: "Hidden" },
    fr: { unauthorized: "Non autorisé", userNotFound: "Utilisateur introuvable", exportFailed: "Échec de l'exportation des statistiques", viewsHeader: "Date,Vues du profil", linksHeader: "Titre du lien,URL,Total clics,Statut", active: "Actif", hidden: "Masqué" },
  }[locale];
}

export function getPublicMetadataCopy(locale: Locale) {
  return {
    ar: {
      ogLocale: "ar_AR",
      homeTitle: "AN LINKS | المنصة العربية الأولى لصفحات الروابط والـ Bio",
      homeDesc: "اجمع كل روابطك وقنواتك ومتجرك في صفحة واحدة احترافية وسريعة، وضعها في خانة النبذة على شبكات التواصل.",
      featuresTitle: "المميزات المتقدمة | منصة AN LINKS",
      featuresDesc: "استكشف كافة مزايا منصة AN LINKS: فاحص الروابط الذكي، بيع المنتجات الرقمية، إحصاءات خالية من البوتات، وتصميم بينتو متطور.",
      privacyTitle: "سياسة الخصوصية وحماية البيانات | AN LINKS",
      privacyDesc: "سياسة حماية البيانات الشخصية والخصوصية المتبعة في منصة AN LINKS وفقاً لنظام حماية البيانات الشخصية (PDPL).",
      termsTitle: "شروط الاستخدام والخدمة | AN LINKS",
      termsDesc: "الشروط والضوابط المنظمة لاستخدام منصة AN LINKS وسياسات الاشتراكات وحوكمة المحتوى.",
      securityTitle: "الأمان والموثوقية | AN LINKS",
      securityDesc: "معايير الأمان المتقدمة، التشفير، وحماية البنية التحتية لمنصة AN LINKS.",
      notFoundTitle: "الصفحة غير موجودة | AN LINKS",
      notFoundDesc: "المستخدم غير موجود أو تم إيقاف حسابه",
      officialLinks: (name: string) => `صفحة الروابط الرسمية لـ ${name}`,
    },
    en: {
      ogLocale: "en_US",
      homeTitle: "AN LINKS | All-in-One Creator Bio Page & Digital Storefront",
      homeDesc: "Unify your links, digital products, courses, bookings, and newsletter in one high-converting Bento bio page.",
      featuresTitle: "Features | AN LINKS",
      featuresDesc: "Explore AN LINKS features: Link Sentinel uptime monitoring, digital commerce, bot-filtered analytics, and Bento design.",
      privacyTitle: "Privacy Policy & Data Protection | AN LINKS",
      privacyDesc: "Personal data protection and privacy practices on AN LINKS compliant with modern privacy regulations.",
      termsTitle: "Terms of Service | AN LINKS",
      termsDesc: "Terms and conditions governing AN LINKS accounts, subscriptions, creator commerce, and platform governance.",
      securityTitle: "Security & Trust | AN LINKS",
      securityDesc: "Enterprise-grade encryption, authentication hardening, and infrastructure safeguards on AN LINKS.",
      notFoundTitle: "Page Not Found | AN LINKS",
      notFoundDesc: "This creator page is unavailable or does not exist.",
      officialLinks: (name: string) => `Official links and store for ${name}`,
    },
    fr: {
      ogLocale: "fr_FR",
      homeTitle: "AN LINKS | Votre page bio tout-en-un et boutique créateur",
      homeDesc: "Rassemblez vos liens, produits numériques, formations, rendez-vous et newsletter sur une page Bento performante.",
      featuresTitle: "Fonctionnalités | AN LINKS",
      featuresDesc: "Découvrez AN LINKS : sentinelle de liens, vente digitale, statistiques filtrées sans bots et design Bento.",
      privacyTitle: "Politique de confidentialité | AN LINKS",
      privacyDesc: "Politique de protection des données personnelles et de confidentialité sur AN LINKS.",
      termsTitle: "Conditions d'utilisation | AN LINKS",
      termsDesc: "Conditions générales régissant les comptes AN LINKS, abonnements et boutiques créateurs.",
      securityTitle: "Sécurité et fiabilité | AN LINKS",
      securityDesc: "Chiffrement avancé, protection des comptes et sécurité d'infrastructure sur AN LINKS.",
      notFoundTitle: "Page introuvable | AN LINKS",
      notFoundDesc: "Cette page créateur est introuvable ou indisponible.",
      officialLinks: (name: string) => `Liens officiels et boutique de ${name}`,
    },
  }[locale];
}
