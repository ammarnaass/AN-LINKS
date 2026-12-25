import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import type { Locale } from "@/shared/i18n";
import { isUnlimitedQuota, normalizeLocalizedFeaturesJson } from "@/shared/types/subscription.types";
import { PRICING_PLANS } from "../constants/pricing-plans";
import type { PricingPlan } from "../types/pricing.types";
import type { LivePlanWithMeta } from "../types/pricing-page.types";

type QuotaConfig = NonNullable<LivePlanWithMeta["quotas"]>;

function quotaBullet(value: number, isAr: boolean, arUnlimited: string, enUnlimited: string, arLimited: string, enLimited: string): string {
  if (isUnlimitedQuota(value)) return isAr ? arUnlimited : enUnlimited;
  return isAr ? arLimited.replace("{value}", String(value)) : enLimited.replace("{value}", String(value));
}

function buildQuotaFeatureBullets(q: QuotaConfig, isAr: boolean): string[] {
  const bullets: string[] = [];
  if (typeof q.maxLinks === "number") {
    bullets.push(quotaBullet(q.maxLinks, isAr, "روابط غير محدودة", "Unlimited bio links", "حتى {value} رابطاً في الصفحة", "Up to {value} links"));
  }
  if (typeof q.maxSocials === "number") {
    bullets.push(quotaBullet(q.maxSocials, isAr, "شبكات تواصل اجتماعي غير محدودة", "Unlimited social profiles", "حتى {value} شبكة تواصل اجتماعي", "Up to {value} social links"));
  }
  bullets.push(isAr ? `عمولة المنصة على المبيعات: ${q.storeCommissionRate ?? 5}%` : `${q.storeCommissionRate ?? 5}% platform store fee`);
  if (q.allowCustomDomain) bullets.push(isAr ? "ربط نطاق خاص (Custom Domain)" : "Custom domain support");
  if (q.allowRemoveBranding) bullets.push(isAr ? "إزالة شعار AN LINKS" : "Remove AN LINKS branding");
  if (q.allowAppointments) bullets.push(isAr ? "حجز المواعيد والاستشارات" : "Appointments & 1:1 bookings");
  if (q.allowAiCopilot) bullets.push(isAr ? "مساعد الذكاء الاصطناعي (AI Copilot)" : "AI Copilot assistant");
  if (q.allowOutgoingWebhooks) bullets.push(isAr ? "تكاملات Webhooks الصادرة" : "Outgoing Webhooks");
  if (q.customCssAllowed) bullets.push(isAr ? "تخصيص متقدم عبر Custom CSS" : "Custom CSS styling");
  if (q.allowPrioritySupport) bullets.push(isAr ? "دعم فني مخصص ذو أولوية" : "Priority support");
  return bullets;
}

export function buildLivePlanFeatures(lp: LivePlanWithMeta, isAr: boolean): string[] {
  const bullets = lp.quotas ? buildQuotaFeatureBullets(lp.quotas, isAr) : [];
  const extra = normalizeLocalizedFeaturesJson(lp.featuresJson);
  const localizedExtra = isAr ? extra.ar : (extra.en.length ? extra.en : extra.ar);
  for (const item of localizedExtra) {
    if (!bullets.includes(item)) bullets.push(item);
  }
  return bullets;
}

function usdPriceAmount(lp: LivePlanWithMeta, cycle: "MONTHLY" | "YEARLY"): number | undefined {
  return lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === cycle)?.amount;
}

function resolvePlanTag(lp: LivePlanWithMeta, isAr: boolean, locale: Locale): string {
  return isAr
    ? (lp.badgeAr || localizePlanBadge(lp.badgeAr, locale))
    : (lp.badgeEn || localizePlanBadge(lp.badgeAr, locale));
}

export function mapLivePlanToPricingPlan(
  lp: LivePlanWithMeta,
  params: { isAr: boolean; locale: Locale; ctaText: string }
): PricingPlan {
  const { isAr, locale, ctaText } = params;
  const fallback = PRICING_PLANS.find((p) => p.id === lp.slug);
  const liveFeatures = buildLivePlanFeatures(lp, isAr);
  const yearlyUsd = usdPriceAmount(lp, "YEARLY");
  const name = (isAr ? lp.nameAr : lp.nameEn) || lp.nameAr || fallback?.name || lp.slug;

  return {
    id: lp.slug,
    name,
    tag: resolvePlanTag(lp, isAr, locale) || fallback?.tag || "",
    priceMonthly: usdPriceAmount(lp, "MONTHLY") ?? fallback?.priceMonthly ?? 0,
    priceYearly: Math.round((yearlyUsd ?? fallback?.priceYearlyTotal ?? 0) / 12),
    priceYearlyTotal: yearlyUsd ?? fallback?.priceYearlyTotal,
    prices: lp.prices,
    isPopular: Boolean(lp.isPopular ?? fallback?.isPopular),
    description: (isAr ? lp.descriptionAr : (lp.descriptionEn || lp.descriptionAr)) || fallback?.description || "",
    features: liveFeatures.length > 0 ? liveFeatures : (fallback?.features || []),
    ctaText,
    ctaLink: `/register?plan=${lp.slug}`,
  };
}
