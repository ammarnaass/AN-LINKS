import type { LocalizedFeaturesJson } from "@/shared/types/subscription.types";
import type {
  AdminSubscriptionPlanItem,
  UpsertPlanInput,
} from "../../../types/admin.types";
import type { PlanGeneralData } from "./plans/PlanGeneralFields";
import { formatPricesState, type PricesMatrixState } from "./plans/PlanPricingMatrix";

export function isFreePlanSlug(slug: string): boolean {
  return slug.trim().toLowerCase() === "free";
}

export function validatePlanEditorForm(params: {
  general: PlanGeneralData;
  pricesState: PricesMatrixState;
  isFreePlan: boolean;
  isAr: boolean;
  requiredMessage: string;
}): string | null {
  const { general, pricesState, isFreePlan, isAr, requiredMessage } = params;
  const cleanSlug = general.slug.trim().toLowerCase();
  if (!cleanSlug || !general.nameAr.trim()) return requiredMessage;
  if (!isFreePlan && ((pricesState.USD?.monthly ?? 0) <= 0 || (pricesState.USD?.yearly ?? 0) <= 0)) {
    return isAr
      ? "السعر الشهري والسنوي بعملة USD يجب أن يكون أكبر من الصفر للباقات المدفوعة."
      : "Monthly and yearly USD prices must be greater than zero for paid plans.";
  }
  return null;
}

export function buildPlanSaveInput(params: {
  plan?: AdminSubscriptionPlanItem | null;
  general: PlanGeneralData;
  features: LocalizedFeaturesJson;
  pricesState: PricesMatrixState;
  isFreePlan: boolean;
}): UpsertPlanInput {
  const { plan, general, features, pricesState, isFreePlan } = params;
  const cleanSlug = general.slug.trim().toLowerCase();
  return {
    id: plan?.id,
    slug: cleanSlug,
    nameAr: general.nameAr.trim(),
    nameEn: general.nameEn.trim() || cleanSlug,
    descriptionAr: general.descriptionAr.trim(),
    descriptionEn: general.descriptionEn.trim(),
    badgeAr: general.badgeAr.trim() || undefined,
    badgeEn: general.badgeEn.trim() || undefined,
    isPopular: general.isPopular,
    featuresJson: features,
    sortOrder: Number(general.sortOrder),
    isActive: general.isActive,
    prices: formatPricesState(pricesState, isFreePlan),
    replacePriceOverrides: true,
    quotas: plan?.quotas,
  };
}
