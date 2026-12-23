import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import {
  convertWithCatalog,
  getActiveCurrencyCatalog,
} from "@/shared/server/currency-catalog.server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  clampQuantityFromConfig,
  computeNfcConfigVersion,
  DEFAULT_NFC_PRODUCT_CONFIG,
  getBulkDiscountFromConfig,
} from "@/shared/utils/nfc-product-config.schema";
import type { NfcCardMaterial } from "../types/nfc.types";
import type { NfcCarrier, NfcOrderQuote } from "../types/nfc-orders.types";
import { getNfcProductConfigState } from "./nfc-product-config.service";

type CurrencyCatalogResult = Awaited<ReturnType<typeof getActiveCurrencyCatalog>>;

/** Static fallback map kept for standalone unit tests & legacy callers. */
export const MATERIAL_SURCHARGE_SAR: Record<NfcCardMaterial, number> = Object.fromEntries(
  DEFAULT_NFC_PRODUCT_CONFIG.materials.map((m) => [m.key, m.surcharge])
) as Record<NfcCardMaterial, number>;

export function getRegionShippingMultiplier(
  countryCode: string,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  const upper = (countryCode || "").trim().toUpperCase();
  const found = config.countries.find((c) => c.code === upper);
  if (found) return found.shippingMultiplier;
  return upper === "SA" ? 1 : 1.65;
}

export function getBulkDiscountPercent(
  quantity: number,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  return getBulkDiscountFromConfig(quantity, config);
}

export function clampOrderQuantity(
  raw: unknown,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  return clampQuantityFromConfig(raw, config);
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
      return `${new URL(card.nfcTapUrl).origin}${trimmed}`;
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
      where: { userId: params.userId, couponCode: normalized, status: { notIn: ["CANCELLED", "REFUNDED"] } },
    });
    if (userUses >= coupon.maxUsesPerUser) return { code: null, percent: 0, error: COUPON_MESSAGES.userMaxed[loc] };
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
  productConfig?: NfcProductConfig;
  configVersion?: string;
}): Promise<NfcOrderQuote> {
  const state = params.productConfig
    ? { config: params.productConfig, configVersion: params.configVersion || computeNfcConfigVersion(params.productConfig) }
    : await getNfcProductConfigState({ strictDb: false });
  const cfg = state.config;

  const matKey = ((params.material || "matte_black").toLowerCase() as NfcCardMaterial);
  const matEntry = cfg.materials.find((m) => m.key === matKey);
  const quantity = clampOrderQuantity(params.quantity, cfg);

  const enabledCountry = cfg.countries.find((c) => c.code === (params.country || "").trim().toUpperCase())
    || cfg.countries.find((c) => c.isEnabled)
    || cfg.countries[0];
  const country = enabledCountry.code;

  const requestedCarrier = (params.carrier || "").trim().toUpperCase();
  const carrierEntry = cfg.carriers.find((c) => c.code === requestedCarrier)
    || cfg.carriers.find((c) => c.isEnabled)
    || cfg.carriers[0];

  const surchargeRef = matEntry?.surcharge ?? 0;
  const unitPriceRef = cfg.baseCardPrice + surchargeRef;
  const subtotalRef = unitPriceRef * quantity;

  const bulkDiscountPercent = getBulkDiscountFromConfig(quantity, cfg);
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

  const discountRef = (subtotalRef * effectiveDiscountPercent) / 100;
  const regionShippingMultiplier = enabledCountry.shippingMultiplier;
  const shippingRef = carrierEntry.cost * regionShippingMultiplier;
  const totalRef = Math.max(0, subtotalRef - discountRef + shippingRef);

  const catalog = params.catalog ?? (await getActiveCurrencyCatalog());
  const reqCurr = (params.requestedCurrency || "").trim().toUpperCase();
  const currency = reqCurr && catalog.rateMap[reqCurr] ? reqCurr : catalog.baseCurrency;
  const refCurr = cfg.referenceCurrency || "SAR";

  const convertFromRef = (amount: number) =>
    roundMoney(convertWithCatalog(amount, refCurr, currency, catalog), currency);

  const unitPrice = convertFromRef(unitPriceRef);
  const materialSurcharge = convertFromRef(surchargeRef);
  const subtotal = roundMoney(unitPrice * quantity, currency);
  const discountAmount = roundMoney((subtotal * effectiveDiscountPercent) / 100, currency);
  const shippingCost = convertFromRef(shippingRef);
  const totalAmount = roundMoney(Math.max(0, subtotal - discountAmount + shippingCost), currency);

  const liveGateway = await prisma.paymentGateway.findFirst({
    where: { isEnabled: true, isTestMode: false },
    select: { id: true },
  });

  return {
    material: matKey,
    quantity,
    country,
    carrier: carrierEntry.code as NfcCarrier,
    currency,
    referenceCurrency: refCurr,
    configVersion: state.configVersion,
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
    unitPriceSar: unitPriceRef,
    shippingSar: shippingRef,
    discountSar: discountRef,
    totalSar: totalRef,
    liveGatewayAvailable: Boolean(liveGateway),
    isOrderingEnabled: cfg.isOrderingEnabled,
  };
}
