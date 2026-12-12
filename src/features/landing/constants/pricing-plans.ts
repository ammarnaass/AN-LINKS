import { PricingPlan, PricingComparisonRow, FaqItem } from "../types/pricing.types";
import { PRICING_PLANS } from "@/shared/constants/pricing-plans";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  PlanPriceEntry,
  resolvePlanPriceAmount,
} from "@/shared/lib/pricing-calculator";

export { PRICING_PLANS };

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
