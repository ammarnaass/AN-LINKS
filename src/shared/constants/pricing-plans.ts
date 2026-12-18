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

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "البداية المجانية",
    tag: "للمبتدئين والمستكشفين",
    priceMonthly: 0,
    priceYearly: 0,
    priceYearlyTotal: 0,
    prices: [
      { currency: "SAR", billingCycle: "MONTHLY", amount: 0, isActive: true },
      { currency: "SAR", billingCycle: "YEARLY", amount: 0, isActive: true },
      { currency: "USD", billingCycle: "MONTHLY", amount: 0, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 0, isActive: true },
    ],
    description: "للأفراد وصناع المحتوى الناشئين الراغبين في بناء حضور رقمي أنيق وبدء تنظيم روابطهم.",
    features: [
      "حتى 15 رابطاً في الصفحة الرئيسية",
      "بيع المنتجات الرقمية بعمولة 5%",
      "قالب بينتو الأساسي",
      "إحصاءات الزيارات لآخر 7 أيام",
      "تكامل شبكات التواصل الاجتماعي",
      "رمز QR ذكي للمشاركة",
      "دعم مجتمعي سريع",
    ],
    ctaText: "ابدأ مجاناً الآن",
    ctaLink: "/register",
  },
  {
    id: "creator",
    name: "باقة صناع المحتوى",
    tag: "مثالية للمبدعين",
    priceMonthly: 8,
    priceYearly: 7,
    priceYearlyTotal: 80,
    prices: [
      { currency: "SAR", billingCycle: "MONTHLY", amount: 29, isActive: true },
      { currency: "SAR", billingCycle: "YEARLY", amount: 290, isActive: true },
      { currency: "USD", billingCycle: "MONTHLY", amount: 8, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 80, isActive: true },
      { currency: "AED", billingCycle: "MONTHLY", amount: 29, isActive: true },
      { currency: "AED", billingCycle: "YEARLY", amount: 290, isActive: true },
      { currency: "EGP", billingCycle: "MONTHLY", amount: 390, isActive: true },
      { currency: "EGP", billingCycle: "YEARLY", amount: 3900, isActive: true },
    ],
    description: "مثالية للمؤثرين والمبدعين وأصحاب المتاجر الرقمية الناشئة حتى 25 رابطاً.",
    features: [
      "حتى 25 رابطاً في الصفحة الرئيسية",
      "إزالة علامة AN LINKS وربط دومين خاص",
      "بيع المنتجات والاستشارات (عمولة منصة 0%)",
      "تحليلات مفصلة + قوالب متقدمة",
      "حجز المواعيد + AI Copilot",
      "تخصيص كامل للألوان والخطوط",
    ],
    ctaText: "اختر باقة صناع المحتوى",
    ctaLink: "/register?plan=creator",
  },
  {
    id: "pro",
    name: "صانع المحتوى المحترف",
    tag: "الخيار الأكثر شعبية",
    priceMonthly: 14,
    priceYearly: 12,
    priceYearlyTotal: 140,
    prices: [
      { currency: "SAR", billingCycle: "MONTHLY", amount: 49, isActive: true },
      { currency: "SAR", billingCycle: "YEARLY", amount: 490, isActive: true },
      { currency: "USD", billingCycle: "MONTHLY", amount: 14, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 140, isActive: true },
      { currency: "AED", billingCycle: "MONTHLY", amount: 49, isActive: true },
      { currency: "AED", billingCycle: "YEARLY", amount: 490, isActive: true },
      { currency: "EGP", billingCycle: "MONTHLY", amount: 690, isActive: true },
      { currency: "EGP", billingCycle: "YEARLY", amount: 6900, isActive: true },
    ],
    isPopular: true,
    description: "للمؤثرين والخبراء وصناع المحتوى المحترفين الباحثين عن أعلى معدل تحويل وأقوى تخصيص.",
    features: [
      "جميع مزايا البداية المجانية حتى 100 رابط",
      "فاحص الروابط الذكي (Link Sentinel)",
      "بيع المنتجات الرقمية والاستشارات (عمولة منصة 0%)",
      "تكاملات Webhooks ومساعد الذكاء الاصطناعي",
      "إزالة علامة AN LINKS",
      "ربط نطاق مخصص (Custom Domain)",
      "تخصيص كامل للألوان والخطوط والـ CSS",
      "دعم فني مباشر ذو أولوية",
    ],
    ctaText: "الترقية إلى باقة المحترفين",
    ctaLink: "/register?plan=pro",
  },
  {
    id: "agency",
    name: "الأعمال والوكالات",
    tag: "للعلامات التجارية",
    priceMonthly: 39,
    priceYearly: 33,
    priceYearlyTotal: 390,
    prices: [
      { currency: "SAR", billingCycle: "MONTHLY", amount: 149, isActive: true },
      { currency: "SAR", billingCycle: "YEARLY", amount: 1490, isActive: true },
      { currency: "USD", billingCycle: "MONTHLY", amount: 39, isActive: true },
      { currency: "USD", billingCycle: "YEARLY", amount: 390, isActive: true },
      { currency: "AED", billingCycle: "MONTHLY", amount: 149, isActive: true },
      { currency: "AED", billingCycle: "YEARLY", amount: 1490, isActive: true },
      { currency: "EGP", billingCycle: "MONTHLY", amount: 1990, isActive: true },
      { currency: "EGP", billingCycle: "YEARLY", amount: 19900, isActive: true },
    ],
    description: "للشركات الناشئة، الوكالات الرقمية، والمشاريع الإبداعية بإمكانات غير محدودة و 0% عمولة منصة.",
    features: [
      "جميع مزايا صانع المحتوى المحترف بلا حدود",
      "روابط غير محدودة",
      "بيع المنتجات والخدمات بـ 0% عمولة منصة",
      "تكاملات Webhooks و AI Copilot متقدمة",
      "تصدير تقارير التحليلات بصيغة CSV",
      "دعم فني خاص VIP واستقرار عالي",
      "مدير حساب مخصص وجلسات إرشادية",
    ],
    ctaText: "اختر باقة الوكالات",
    ctaLink: "/register?plan=agency",
  },
];
