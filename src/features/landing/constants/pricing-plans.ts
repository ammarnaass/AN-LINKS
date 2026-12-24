import type { PricingComparisonRow, FaqItem } from "../types/pricing.types";
import { PRICING_PLANS } from "@/shared/constants/pricing-plans";

export { PRICING_PLANS };

export const COMPARISON_FEATURES: PricingComparisonRow[] = [
  { category: "الروابط والمحتوى", feature: "عدد الروابط", free: "حتى 15 رابطاً", pro: "حتى 100 رابط", business: "غير محدود" },
  { category: "الروابط والمحتوى", feature: "شبكات التواصل الاجتماعي", free: "حتى 4 شبكات", pro: "حتى 15 شبكة", business: "غير محدود" },
  { category: "الروابط والمحتوى", feature: "فاحص الروابط التلقائي (Link Sentinel)", free: false, pro: true, business: true },
  { category: "التجارة والتحويل", feature: "بيع المنتجات الرقمية والملفات", free: "عمولة 5%", pro: "عمولة منصة 0%", business: "عمولة منصة 0%" },
  { category: "التجارة والتحويل", feature: "حجز المواعيد والاستشارات 1:1", free: false, pro: true, business: true },
  { category: "الهوية والتخصيص", feature: "قوالب بينتو المضيئة والخلفيات", free: "قوالب أساسية", pro: "قوالب متقدمة", business: "كافة القوالب + CSS مخصص" },
  { category: "الهوية والتخصيص", feature: "إزالة علامة AN LINKS", free: false, pro: true, business: true },
  { category: "الهوية والتخصيص", feature: "ربط نطاق خاص (yourdomain.com)", free: false, pro: true, business: true },
  { category: "التحليلات والأتمتة", feature: "التحليلات الدقيقة ومساعد AI Copilot", free: false, pro: "100 طلب/يوم", business: "500 طلب/يوم" },
  { category: "التحليلات والأتمتة", feature: "خطافات الويب الصادرة (Webhooks)", free: false, pro: false, business: true },
  { category: "الدعم", feature: "دعم فني مخصص ذو أولوية", free: false, pro: false, business: true },
];

export const PRICING_FAQS: FaqItem[] = [
  {
    question: "هل يمكنني الترقية أو تغيير الخطة في أي وقت؟",
    answer: "نعم، يمكنك الترقية بين Free وPro وBusiness في أي وقت من لوحة التحكم.",
  },
  {
    question: "ما هو فاحص الروابط الذكي (Link Sentinel)؟",
    answer: "هو نظام مراقبة يعمل على مدار الساعة يفحص جميع الروابط في صفحتك، وفي حال تعطل أي رابط يرسل لك تنبيهاً فورياً لمنع خسارة الزيارات والعملاء.",
  },
  {
    question: "هل هناك خطط مدفوعة سنوية بتوفير مالي؟",
    answer: "نعم، الاشتراك السنوي يمنحك شهرين مجاناً (~17% توفير) على باقتي المحترفين (Pro) والأعمال (Business).",
  },
  {
    question: "كيف أستلم أرباح بيع المنتجات الرقمية والاستشارات؟",
    answer: "يمكنك طلب سحب أرباحك مباشرة عبر لوحة التحكم إلى حسابك البنكي (IBAN)، وتتم مراجعة ومعالجة الطلبات وفق معايير الأمان المالي المعتمدة.",
  },
];
