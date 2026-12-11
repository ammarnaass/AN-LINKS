import { ServiceError, type LocalizedMessageMap } from "@/shared/lib/service-error";

export const AFFILIATE_ERRORS = {
  CODE_TOO_SHORT: {
    status: 400,
    messages: {
      ar: "رمز الإحالة يجب أن يحتوي على 3 خانات على الأقل",
      en: "Affiliate code must be at least 3 characters",
      fr: "Le code d'affiliation doit contenir au moins 3 caractères",
    },
  },
  CREATOR_NOT_FOUND: {
    status: 404,
    messages: {
      ar: "صانع المحتوى المطلوب غير موجود",
      en: "Requested creator not found",
      fr: "Créateur introuvable",
    },
  },
  PROGRAM_DISABLED: {
    status: 403,
    messages: {
      ar: "برنامج التسويق بالعمولة معطل حالياً من قِبل صانع المحتوى",
      en: "This creator's affiliate program is currently disabled",
      fr: "Le programme d'affiliation de ce créateur est désactivé",
    },
  },
  SELF_REFERRAL_FORBIDDEN: {
    status: 403,
    messages: {
      ar: "لا يسمح هذا البرنامج بإنشاء رابط إحالة ذاتي لنفس الحساب",
      en: "Self-referrals are not allowed in this affiliate program",
      fr: "L'auto-parrainage n'est pas autorisé dans ce programme",
    },
  },
  INVALID_TARGET_TYPE: {
    status: 400,
    messages: {
      ar: "نوع الهدف المطلوب للإحالة غير صالح",
      en: "Invalid affiliate referral target type",
      fr: "Type de cible d'affiliation invalide",
    },
  },
  PRODUCT_NOT_OWNED: {
    status: 404,
    messages: {
      ar: "المنتج المحدد غير تابع لهذا المتجر",
      en: "Selected product does not belong to this store",
      fr: "Le produit sélectionné n'appartient pas à cette boutique",
    },
  },
  SERVICE_NOT_OWNED: {
    status: 404,
    messages: {
      ar: "الخدمة المحددة غير تابعة لهذا المتجر",
      en: "Selected service does not belong to this store",
      fr: "Le service sélectionné n'appartient pas à cette boutique",
    },
  },
  CODE_EXISTS: {
    status: 409,
    messages: {
      ar: "رمز الإحالة مستخدم بالفعل، يرجى اختيار رمز آخر",
      en: "Referral code is already taken; please choose another",
      fr: "Ce code d'affiliation est déjà utilisé",
    },
  },
} as const satisfies Record<string, { status: number; messages: LocalizedMessageMap }>;

export function affiliateError(key: keyof typeof AFFILIATE_ERRORS): ServiceError {
  const entry = AFFILIATE_ERRORS[key];
  return new ServiceError(`AFFILIATE_${key}`, entry.status, entry.messages);
}
