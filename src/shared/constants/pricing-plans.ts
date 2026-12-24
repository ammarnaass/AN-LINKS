import { PlanPriceEntry } from "@/shared/lib/pricing-calculator";

export interface PricingPlan {
  id: string;
  name: string;
  tag: string;
  priceMonthly: number;
  priceYearly: number;
  priceYearlyTotal?: number;
  prices?: PlanPriceEntry[];
  description: string;
  features: string[];
  isPopular?: boolean;
  ctaText: string;
  ctaLink: string;
}

/**
 * Fallback plan catalog used only when the database is empty or unreachable.
 * Live plan names, descriptions, badges, quotas, and prices are loaded from PostgreSQL.
 */
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "الباقة المجانية",
    tag: "للمبتدئين والأفراد",
    priceMonthly: 0,
    priceYearly: 0,
    priceYearlyTotal: 0,
    prices: [
      { currency: "USD", billingCycle: "MONTHLY", amount: 0, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 0, isActive: true },
    ],
    description: "للأفراد والمبتدئين لبناء صفحة روابط أنيقة والانطلاق مجاناً.",
    features: [
      "حتى 15 رابطاً في الصفحة الرئيسية",
      "حتى 4 شبكات تواصل اجتماعي",
      "بيع المنتجات الرقمية بعمولة 5%",
      "قالب بينتو الأساسي",
      "إحصاءات الزيارات الأساسية",
      "رمز QR ذكي للمشاركة",
    ],
    ctaText: "ابدأ مجاناً الآن",
    ctaLink: "/register",
  },
  {
    id: "pro",
    name: "باقة المحترفين",
    tag: "الأكثر شعبية",
    priceMonthly: 14,
    priceYearly: 12,
    priceYearlyTotal: 140,
    prices: [
      { currency: "USD", billingCycle: "MONTHLY", amount: 14, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 140, isActive: true },
    ],
    isPopular: true,
    description: "للمبدعين ورواد الأعمال مع تحليلات دقيقة ودومين مخصص وعمولة متجر 0%.",
    features: [
      "حتى 100 رابط و15 شبكة تواصل اجتماعي",
      "إزالة علامة AN LINKS",
      "ربط نطاق مخصص (Custom Domain)",
      "بيع المنتجات والاستشارات (عمولة منصة 0%)",
      "تحليلات مفصلة + قوالب متقدمة",
      "حجز المواعيد ومساعد الذكاء الاصطناعي (100/يوم)",
    ],
    ctaText: "الترقية إلى باقة المحترفين",
    ctaLink: "/register?plan=pro",
  },
  {
    id: "business",
    name: "باقة الأعمال",
    tag: "للشركات والعلامات",
    priceMonthly: 39,
    priceYearly: 33,
    priceYearlyTotal: 390,
    prices: [
      { currency: "USD", billingCycle: "MONTHLY", amount: 39, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 390, isActive: true },
    ],
    description: "للشركات والعلامات التجارية بروابط غير محدودة وتكاملات Webhooks وCSS مخصص.",
    features: [
      "روابط وشبكات تواصل اجتماعي غير محدودة",
      "جميع مزايا باقة المحترفين بعمولة منصة 0%",
      "تكاملات Webhooks الصادرة ومساعد AI (500/يوم)",
      "تخصيص كامل عبر Custom CSS",
      "تصدير تقارير التحليلات والتحكم المتقدم",
      "دعم فني مباشر ذو أولوية قصوى",
    ],
    ctaText: "اختر باقة الأعمال",
    ctaLink: "/register?plan=business",
  },
];
