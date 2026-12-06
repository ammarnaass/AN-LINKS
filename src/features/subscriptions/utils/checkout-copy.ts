export interface CheckoutCopy {
  invalidCoupon: string;
  couponApplied: (label: string) => string;
  couponValidateError: string;
  checkoutFailed: string;
  unexpectedError: string;
}

const CHECKOUT_COPY_MAP: Record<"ar" | "en" | "fr", CheckoutCopy> = {
  ar: {
    invalidCoupon: "كود الخصم غير صالح",
    couponApplied: (label) => `تم تطبيق خصم ${label} بنجاح`,
    couponValidateError: "تعذر التحقق من الكوبون",
    checkoutFailed: "فشل إتمام طلب الاشتراك",
    unexpectedError: "حدث خطأ غير متوقع أثناء الدفع",
  },
  en: {
    invalidCoupon: "Invalid coupon code",
    couponApplied: (label) => `Discount (${label}) applied`,
    couponValidateError: "Failed to validate coupon",
    checkoutFailed: "Checkout failed",
    unexpectedError: "Unexpected payment error",
  },
  fr: {
    invalidCoupon: "Code promo invalide",
    couponApplied: (label) => `Remise (${label}) appliquée avec succès`,
    couponValidateError: "Impossible de vérifier le code promo",
    checkoutFailed: "Échec du paiement de l'abonnement",
    unexpectedError: "Erreur de paiement inattendue",
  },
};

export function getCheckoutCopy(locale?: string): CheckoutCopy {
  if (locale === "en") return CHECKOUT_COPY_MAP.en;
  if (locale === "fr") return CHECKOUT_COPY_MAP.fr;
  return CHECKOUT_COPY_MAP.ar;
}
