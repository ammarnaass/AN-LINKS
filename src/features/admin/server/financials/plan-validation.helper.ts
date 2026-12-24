import type {
  AdminPlanQuotaConfig,
  AdminPlanPriceItem,
  UpsertPlanInput,
  UpsertQuotaInput,
} from "../../types/admin.types";

export const PROTECTED_PLAN_SLUGS = new Set(["free", "pro", "business"]);
const VALID_CYCLES = new Set(["MONTHLY", "YEARLY", "LIFETIME"]);
const VALID_CURRENCY = /^[A-Z]{3}$/;

export class PlanMutationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PlanMutationError";
    this.status = status;
  }
}

export function validatePlanQuotasPayload(
  quotas?: Partial<AdminPlanQuotaConfig> | UpsertQuotaInput
): void {
  if (!quotas) return;
  if (quotas.maxLinks !== undefined) {
    const val = Number(quotas.maxLinks);
    if (!Number.isInteger(val) || val < 0 || val > 100000) {
      throw new PlanMutationError("حد الروابط يجب أن يكون عدداً صحيحاً بين 0 و 100000", 400);
    }
  }
  if (quotas.maxSocials !== undefined) {
    const val = Number(quotas.maxSocials);
    if (!Number.isInteger(val) || val < 0 || val > 100000) {
      throw new PlanMutationError("حد الشبكات الاجتماعية يجب أن يكون عدداً صحيحاً بين 0 و 100000", 400);
    }
  }
  if (quotas.storeCommissionRate !== undefined) {
    const rate = Number(quotas.storeCommissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      throw new PlanMutationError("نسبة عمولة المتجر يجب أن تكون بين 0% و 100%", 400);
    }
  }
}

export function validatePlanPricesPayload(
  slug: string,
  prices?: AdminPlanPriceItem[]
): AdminPlanPriceItem[] | undefined {
  if (!prices) return undefined;
  const isFree = slug.trim().toLowerCase() === "free";
  const normalized: AdminPlanPriceItem[] = [];

  for (const item of prices) {
    const currency = String(item.currency || "").trim().toUpperCase();
    const cycle = String(item.billingCycle || "").trim().toUpperCase();
    const amount = Number(item.amount);
    const originalAmount =
      item.originalAmount !== undefined && item.originalAmount !== null
        ? Number(item.originalAmount)
        : null;

    if (!VALID_CURRENCY.test(currency)) {
      throw new PlanMutationError(`رمز عملة غير صالح: ${item.currency}`, 400);
    }
    if (!VALID_CYCLES.has(cycle)) {
      throw new PlanMutationError(`دورة فوترة غير صالحة: ${item.billingCycle}`, 400);
    }
    if (!Number.isFinite(amount) || amount < 0) {
      throw new PlanMutationError(`السعر غير صالح للعملة ${currency}`, 400);
    }
    if (!isFree && item.isActive !== false && amount <= 0) {
      throw new PlanMutationError(
        `لا يمكن حفظ سعر صفري للباقة المدفوعة (${currency} - ${cycle}). عطّل السعر المخصص لتفعيل التحويل التلقائي من USD.`,
        400
      );
    }
    if (originalAmount !== null && (!Number.isFinite(originalAmount) || originalAmount < 0)) {
      throw new PlanMutationError(`السعر قبل الخصم غير صالح للعملة ${currency}`, 400);
    }

    normalized.push({
      id: item.id,
      currency,
      billingCycle: cycle as AdminPlanPriceItem["billingCycle"],
      amount,
      originalAmount,
      isActive: item.isActive !== false,
    });
  }

  return normalized;
}

export function validateUpsertPlanInput(input: UpsertPlanInput): {
  slug: string;
  prices?: AdminPlanPriceItem[];
} {
  if (!input || typeof input !== "object") {
    throw new PlanMutationError("بيانات الباقة غير صالحة", 400);
  }
  const slug = String(input.slug || "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,40}$/.test(slug)) {
    throw new PlanMutationError("معرّف الباقة (slug) يجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط", 400);
  }
  if (!String(input.nameAr || "").trim() || !String(input.nameEn || "").trim()) {
    throw new PlanMutationError("اسم الباقة بالعربية والإنجليزية مطلوب", 400);
  }
  if (input.sortOrder !== undefined && (!Number.isInteger(Number(input.sortOrder)) || Number(input.sortOrder) < 0)) {
    throw new PlanMutationError("ترتيب العرض يجب أن يكون عدداً صحيحاً غير سالب", 400);
  }

  validatePlanQuotasPayload(input.quotas);
  const prices = validatePlanPricesPayload(slug, input.prices);
  return { slug, prices };
}
