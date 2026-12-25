import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import {
  convertWithCatalog,
  getActiveCurrencyCatalog,
} from "@/shared/server/currency-catalog.server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  computeNfcConfigVersion,
  getBulkDiscountFromConfig,
} from "@/shared/utils/nfc-product-config.schema";
import type { NfcCardMaterial } from "../types/nfc.types";
import type { NfcCarrier, NfcOrderQuote } from "../types/nfc-orders.types";
import { getNfcProductConfigState } from "./nfc-product-config.service";
import { resolveNfcCouponDiscountPercent } from "./nfc-pricing-coupon.helper";
import {
  clampOrderQuantity,
  getBulkDiscountPercent,
  getRegionShippingMultiplier,
  MATERIAL_SURCHARGE_SAR,
  resolveProgrammedUrl,
} from "./nfc-pricing-utils";

export {
  MATERIAL_SURCHARGE_SAR,
  getRegionShippingMultiplier,
  getBulkDiscountPercent,
  clampOrderQuantity,
  resolveProgrammedUrl,
};

type CurrencyCatalogResult = Awaited<ReturnType<typeof getActiveCurrencyCatalog>>;

/** Compute a multi-currency quote for an NFC card order including bulk/coupon discounts and shipping. */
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
  const couponResult = await resolveNfcCouponDiscountPercent({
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
