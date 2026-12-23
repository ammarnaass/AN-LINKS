import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import {
  convertWithCatalog,
  getActiveCurrencyCatalog,
} from "@/shared/server/currency-catalog.server";

type CurrencyCatalogResult = Awaited<ReturnType<typeof getActiveCurrencyCatalog>>;
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { NfcCardMaterial } from "../types/nfc.types";
import type { NfcCarrier, NfcOrderQuote } from "../types/nfc-orders.types";
import { BASE_CARD_PRICE, resolveCarrierInfo, resolveCountryCode } from "./nfc-fulfillment.helper";

/** Additional unit surcharge (in SAR base reference) keyed strictly by NfcCardMaterial. */
export const MATERIAL_SURCHARGE_SAR: Record<NfcCardMaterial, number> = {
  matte_black: 0,
  pearl_minimal: 15,
  brushed_metal: 35,
  emerald_glass: 45,
  royal_gold: 60,
  custom: 25,
};

export function getRegionShippingMultiplier(countryCode: string): number {
  const code = resolveCountryCode(countryCode);
  return code === "SA" ? 1 : 1.65;
}

export function getBulkDiscountPercent(quantity: number): number {
  if (quantity >= 10) return 20;
  if (quantity >= 5) return 10;
  return 0;
}

export function clampOrderQuantity(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.min(50, Math.max(1, Math.round(raw)));
  }
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    return Math.min(50, Math.max(1, Number.parseInt(raw.trim(), 10)));
  }
  return 1;
}

export function resolveProgrammedUrl(card: {
  targetMode?: string | null;
  customTargetUrl?: string | null;
  nfcTapUrl: string;
}): string {
  if (card.targetMode === "DIRECT_URL" && card.customTargetUrl) {
    const trimmed = card.customTargetUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith("/")) {
      const origin = new URL(card.nfcTapUrl).origin;
      return `${origin}${trimmed}`;
    }
  }
  return card.nfcTapUrl;
}

const COUPON_MESSAGES: Record<
  "invalid" | "notYet" | "expired" | "maxed" | "userMaxed" | "scope" | "fixedNotSupported",
  Record<Locale, string>
> = {
  invalid: { ar: "كود الخصم غير صالح أو غير مفعّل", en: "Invalid or inactive coupon code", fr: "Code promo invalide ou inactif" },
  notYet: { ar: "كود الخصم لم يبدأ سريانه بعد", en: "Coupon is not active yet", fr: "Ce code promo n'est pas encore actif" },
  expired: { ar: "انتهت صلاحية كود الخصم", en: "Coupon has expired", fr: "Ce code promo a expiré" },
  maxed: { ar: "تم استنفاد الحد الأقصى لاستخدام الكوبون", en: "Coupon usage limit reached", fr: "Limite d'utilisation du code atteinte" },
  userMaxed: { ar: "استهلكت الحد الأقصى المسموح لهذا الكوبون", en: "You already used this coupon", fr: "Vous avez déjà utilisé ce code" },
  scope: { ar: "هذا الكوبون مخصص للاشتراكات فقط", en: "Coupon applies only to subscription plans", fr: "Ce code s'applique uniquement aux abonnements" },
  fixedNotSupported: { ar: "الخصم المئوي فقط مدعوم لبطاقات NFC", en: "Only percentage coupons apply to NFC cards", fr: "Seules les remises en % sont acceptées" },
};

async function resolveCouponDiscountPercent(params: {
  couponCode?: string | null;
  userId?: string;
  locale?: Locale;
}): Promise<{ code: string | null; percent: number; error?: string }> {
  const loc: Locale = params.locale === "en" ? "en" : params.locale === "fr" ? "fr" : "ar";
  const normalized = typeof params.couponCode === "string" ? params.couponCode.trim().toUpperCase() : "";
  if (!normalized) return { code: null, percent: 0 };

  const coupon = await prisma.promotionCoupon.findUnique({ where: { code: normalized } });
  if (!coupon || !coupon.isActive) return { code: null, percent: 0, error: COUPON_MESSAGES.invalid[loc] };

  const now = Date.now();
  if (coupon.validFrom && coupon.validFrom.getTime() > now) return { code: null, percent: 0, error: COUPON_MESSAGES.notYet[loc] };
  if (coupon.validUntil && coupon.validUntil.getTime() < now) return { code: null, percent: 0, error: COUPON_MESSAGES.expired[loc] };

  const pendingHolds = await prisma.nfcCardOrder.count({
    where: { couponCode: normalized, status: "PENDING_PAYMENT" },
  });
  if (coupon.maxUses !== null && coupon.usedCount + pendingHolds >= coupon.maxUses) {
    return { code: null, percent: 0, error: COUPON_MESSAGES.maxed[loc] };
  }

  if (params.userId && coupon.maxUsesPerUser > 0) {
    const userUses = await prisma.nfcCardOrder.count({
      where: {
        userId: params.userId,
        couponCode: normalized,
        status: { notIn: ["CANCELLED", "REFUNDED"] },
      },
    });
    if (userUses >= coupon.maxUsesPerUser) {
      return { code: null, percent: 0, error: COUPON_MESSAGES.userMaxed[loc] };
    }
  }

  if (coupon.applicablePlanSlugs.length > 0 && !coupon.applicablePlanSlugs.includes("nfc")) {
    return { code: null, percent: 0, error: COUPON_MESSAGES.scope[loc] };
  }

  if (coupon.discountType === "PERCENTAGE" && coupon.discountValue > 0) {
    return { code: normalized, percent: Math.min(90, coupon.discountValue) };
  }
  return { code: null, percent: 0, error: COUPON_MESSAGES.fixedNotSupported[loc] };
}

export async function computeNfcOrderQuote(params: {
  material?: string | null;
  quantity?: unknown;
  country?: string | null;
  carrier?: string | null;
  couponCode?: string | null;
  requestedCurrency?: string | null;
  userId?: string;
  locale?: Locale;
  catalog?: CurrencyCatalogResult;
}): Promise<NfcOrderQuote> {
  const material = ((params.material || "matte_black").toLowerCase() as NfcCardMaterial);
  const quantity = clampOrderQuantity(params.quantity);
  const country = resolveCountryCode(params.country);
  const carrierInfo = resolveCarrierInfo(params.carrier as NfcCarrier | undefined);

  const surchargeSar = MATERIAL_SURCHARGE_SAR[material] ?? 0;
  const unitPriceSar = BASE_CARD_PRICE + surchargeSar;
  const subtotalSar = unitPriceSar * quantity;

  const bulkDiscountPercent = getBulkDiscountPercent(quantity);
  const couponResult = await resolveCouponDiscountPercent({
    couponCode: params.couponCode,
    userId: params.userId,
    locale: params.locale,
  });
  const effectiveDiscountPercent = Math.min(90, Math.max(bulkDiscountPercent, couponResult.percent));
  const appliedDiscountSource: NfcOrderQuote["appliedDiscountSource"] =
    effectiveDiscountPercent <= 0
      ? "none"
      : couponResult.percent >= bulkDiscountPercent && couponResult.code
        ? "coupon"
        : "bulk";

  const discountSar = (subtotalSar * effectiveDiscountPercent) / 100;
  const regionShippingMultiplier = getRegionShippingMultiplier(country);
  const shippingSar = carrierInfo.cost * regionShippingMultiplier;
  const totalSar = Math.max(0, subtotalSar - discountSar + shippingSar);

  const catalog = params.catalog ?? (await getActiveCurrencyCatalog());
  const reqCurr = (params.requestedCurrency || "").trim().toUpperCase();
  const currency = reqCurr && catalog.rateMap[reqCurr] ? reqCurr : catalog.baseCurrency;

  const convert = (sar: number) =>
    roundMoney(convertWithCatalog(sar, "SAR", currency, catalog), currency);

  const unitPrice = convert(unitPriceSar);
  const materialSurcharge = convert(surchargeSar);
  const subtotal = roundMoney(unitPrice * quantity, currency);
  const discountAmount = roundMoney((subtotal * effectiveDiscountPercent) / 100, currency);
  const shippingCost = convert(shippingSar);
  const totalAmount = roundMoney(Math.max(0, subtotal - discountAmount + shippingCost), currency);

  const liveGateway = await prisma.paymentGateway.findFirst({
    where: { isEnabled: true, isTestMode: false },
    select: { id: true },
  });

  return {
    material,
    quantity,
    country,
    carrier: carrierInfo.code,
    currency,
    unitPrice,
    materialSurcharge,
    subtotal,
    bulkDiscountPercent,
    couponCode: couponResult.code,
    couponDiscountPercent: couponResult.percent,
    couponError: couponResult.error,
    appliedDiscountSource,
    discountAmount,
    shippingCost,
    regionShippingMultiplier,
    totalAmount,
    unitPriceSar,
    shippingSar,
    discountSar,
    totalSar,
    liveGatewayAvailable: Boolean(liveGateway),
  };
}
