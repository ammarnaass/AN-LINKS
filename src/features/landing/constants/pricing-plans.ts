import { PricingPlan, PricingComparisonRow, FaqItem } from "../types/pricing.types";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  PlanPriceEntry,
  resolvePlanPriceAmount,
} from "@/features/subscriptions/utils/pricing-calculator";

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
      "5 روابط في الصفحة الرئيسية",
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
      "إزالة علامة روابط المائية",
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

export function calculatePrice(
  plan: PricingPlan,
  isYearly: boolean,
  currencyCode = "USD",
  livePrices?: PlanPriceEntry[]
): number {
  const normalizedCurrency = currencyCode.trim().toUpperCase();
  const prices = livePrices?.length ? livePrices : plan.prices;
  if (normalizedCurrency === "USD" && !livePrices?.length) {
    return isYearly ? plan.priceYearly : plan.priceMonthly;
  }
  const amount = resolvePlanPriceAmount({
    planSlug: plan.id,
    prices,
    cycle: isYearly ? "YEARLY" : "MONTHLY",
    targetCurrency: normalizedCurrency,
    currencies: DEFAULT_CHECKOUT_CURRENCIES,
  });
  return isYearly ? Math.round(amount / 12) : amount;
}

export const COMPARISON_FEATURES: PricingComparisonRow[] = [
  { category: "الروابط والمحتوى", feature: "عدد الروابط", free: "حتى 5 روابط", creator: "حتى 25 رابطاً", pro: "حتى 100 رابط", agency: "غير محدود" },
  { category: "الروابط والمحتوى", feature: "فاحص الروابط التلقائي (Link Sentinel)", free: false, creator: false, pro: true, agency: true },
  { category: "الروابط والمحتوى", feature: "تضمين الوسائط التفاعلية (يوتيوب، سبوتيفاي)", free: true, creator: true, pro: true, agency: true },
  { category: "التجارة والتحويل", feature: "بيع المنتجات الرقمية والملفات", free: "عمولة 10%", creator: "عمولة منصة 0%", pro: "عمولة منصة 0%", agency: "عمولة منصة 0%" },
  { category: "التجارة والتحويل", feature: "حجز المواعيد والاستشارات 1:1", free: false, creator: true, pro: true, agency: true },
  { category: "الهوية والتخصيص", feature: "قوالب بينتو المضيئة", free: "قوالب أساسية", creator: "قوالب متقدمة", pro: "كافة القوالب", agency: "قوالب + CSS مخصص" },
  { category: "الهوية والتخصيص", feature: "إزالة علامة روابط المائية", free: false, creator: true, pro: true, agency: true },
  { category: "الهوية والتخصيص", feature: "ربط نطاق خاص (yourdomain.com)", free: false, creator: true, pro: true, agency: true },
  { category: "التحليلات والأداء", feature: "تصفية روبوتات التواصل الاجتماعي", free: true, creator: true, pro: true, agency: true },
  { category: "التحليلات والأداء", feature: "تصدير البيانات بصيغة CSV", free: false, creator: false, pro: true, agency: true },
  { category: "الأتمتة والربط", feature: "خطافات الويب (Webhooks) + AI Copilot", free: false, creator: "AI Copilot", pro: true, agency: true },
];

export const PRICING_FAQS: FaqItem[] = [
  {
    question: "هل يمكنني الترقية أو تغيير الخطة في أي وقت؟",
    answer: "نعم، يمكنك الترقية أو النزول إلى خطة أخرى في أي وقت من لوحة التحكم، وسيتم احتساب الفارق النسبي تلقائياً.",
  },
  {
    question: "ما هو فاحص الروابط الذكي (Link Sentinel)؟",
    answer: "هو نظام مراقبة يعمل على مدار الساعة يفحص جميع الروابط في صفحتك، وفي حال تعطل أي رابط يرسل لك تنبيهاً فورياً لمنع خسارة الزيارات والعملاء.",
  },
  {
    question: "هل هناك خطط مدفوعة سنوية بتوفير مالي؟",
    answer: "نعم، الاشتراك السنوي يمنحك شهرين مجاناً (~17% توفير) على باقات صناع المحتوى والمحترفين والوكالات.",
  },
  {
    question: "كيف أستلم أرباح بيع المنتجات الرقمية والاستشارات؟",
    answer: "يمكنك طلب سحب أرباحك مباشرة عبر لوحة التحكم إلى حسابك البنكي (IBAN) في السعودية أو دول الخليج، وتتم مراجعة ومعالجة الطلبات وفق معايير الأمان المالي المعتمدة.",
  },
];
