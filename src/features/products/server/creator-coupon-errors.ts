import { ServiceError, type LocalizedMessageMap } from "@/shared/lib/service-error";

export const CREATOR_COUPON_ERRORS = {
  CODE_LENGTH: {
    status: 400,
    messages: {
      ar: "طول كود الخصم يجب أن يكون بين 3 و24 حرفاً",
      en: "Coupon code must be between 3 and 24 characters",
      fr: "Le code promo doit comporter entre 3 et 24 caractères",
    },
  },
  DISCOUNT_POSITIVE: {
    status: 400,
    messages: {
      ar: "قيمة الخصم يجب أن تكون أكبر من صفر",
      en: "Discount value must be greater than zero",
      fr: "La valeur de remise doit être supérieure à zéro",
    },
  },
  PERCENT_MAX: {
    status: 400,
    messages: {
      ar: "نسبة الخصم لا يمكن أن تتجاوز 100%",
      en: "Percentage discount cannot exceed 100%",
      fr: "Le pourcentage de remise ne peut pas dépasser 100 %",
    },
  },
  FIXED_MAX: {
    status: 400,
    messages: {
      ar: "قيمة الخصم الثابت تتجاوز الحد الأقصى المسموح",
      en: "Fixed discount exceeds the maximum allowed amount",
      fr: "La remise fixe dépasse le plafond autorisé",
    },
  },
  INVALID_EXPIRY: {
    status: 400,
    messages: {
      ar: "تاريخ انتهاء الكوبون غير صالح",
      en: "Invalid coupon expiration date",
      fr: "Date d'expiration du coupon invalide",
    },
  },
  PRODUCT_FORBIDDEN: {
    status: 403,
    messages: {
      ar: "المنتج المرتبط غير موجود أو لا تملك صلاحيته",
      en: "Linked product not found or unauthorized",
      fr: "Produit associé introuvable ou non autorisé",
    },
  },
  CODE_EXISTS: {
    status: 400,
    messages: {
      ar: "كود الخصم مستخدم مسبقاً، يرجى اختيار كود آخر",
      en: "Coupon code already exists; choose a different code",
      fr: "Ce code promo existe déjà ; choisissez-en un autre",
    },
  },
  NOT_FOUND: {
    status: 404,
    messages: {
      ar: "الكوبون غير موجود",
      en: "Coupon not found",
      fr: "Coupon introuvable",
    },
  },
} as const satisfies Record<string, { status: number; messages: LocalizedMessageMap }>;

export function creatorCouponError(key: keyof typeof CREATOR_COUPON_ERRORS): ServiceError {
  const entry = CREATOR_COUPON_ERRORS[key];
  return new ServiceError(`COUPON_${key}`, entry.status, entry.messages);
}
