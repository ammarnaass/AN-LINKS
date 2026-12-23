import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { NfcCarrier, NfcOrderQuote } from "../types/nfc-orders.types";
import { BASE_CARD_PRICE, resolveCarrierInfo, resolveCountryCode } from "./nfc-fulfillment.helper";

/** Additional unit surcharge (in SAR base reference) per luxury card material. */
export const MATERIAL_SURCHARGE_SAR: Record<string, number> = {
  matte_black: 0,
  ivory_white: 0,
  obsidian_glass: 25,
  carbon_fiber: 30,
  brushed_silver: 45,
  metallic_gold: 60,
  rose_gold: 60,
};

/** Shipping multiplier by destination region relative to domestic SA rates. */
export function getRegionShippingMultiplier(countryCode: string): number {
  const code = resolveCountryCode(countryCode);
  if (code === "SA") return 1;
  return 1.65; // GCC international air express
}

/** Automatic transparent bulk quantity discount percent (1-50 cards). */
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
  if (card.targetMode === "DIRECT_URL" && card.customTargetUrl && /^https?:\/\//i.test(card.customTargetUrl.trim())) {
    return card.customTargetUrl.trim();
  }
  return card.nfcTapUrl;
}

async function resolveCouponDiscountPercent(couponCode?: string | null): Promise<{
  code: string | null;
  percent: number;
  error?: string;
}> {
  const normalized = typeof couponCode === "string" ? couponCode.trim().toUpperCase() : "";
  if (!normalized) return { code: null, percent: 0 };

  const coupon = await prisma.promotionCoupon.findUnique({
    where: { code: normalized },
  });
  if (!coupon || !coupon.isActive) {
    return { code: null, percent: 0, error: "Invalid or inactive coupon code" };
  }
  if (coupon.validUntil && coupon.validUntil.getTime() < Date.now()) {
    return { code: null, percent: 0, error: "Coupon has expired" };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { code: null, percent: 0, error: "Coupon usage limit reached" };
  }
  if (coupon.discountType === "PERCENTAGE" && coupon.discountValue > 0) {
    return { code: normalized, percent: Math.min(90, coupon.discountValue) };
  }
  return { code: null, percent: 0, error: "Coupon type is not applicable to NFC cards" };
}

export async function computeNfcOrderQuote(params: {
  material?: string | null;
  quantity?: unknown;
  country?: string | null;
  carrier?: string | null;
  couponCode?: string | null;
  requestedCurrency?: string | null;
}): Promise<NfcOrderQuote> {
  const material = (params.material || "matte_black").toLowerCase();
  const quantity = clampOrderQuantity(params.quantity);
  const country = resolveCountryCode(params.country);
  const carrierInfo = resolveCarrierInfo(params.carrier as NfcCarrier | undefined);

  const surchargeSar = MATERIAL_SURCHARGE_SAR[material] ?? 0;
  const unitPriceSar = BASE_CARD_PRICE + surchargeSar;
  const subtotalSar = unitPriceSar * quantity;

  const bulkDiscountPercent = getBulkDiscountPercent(quantity);
  const couponResult = await resolveCouponDiscountPercent(params.couponCode);
  const combinedDiscountPercent = Math.min(
    90,
    bulkDiscountPercent + couponResult.percent
  );
  const discountSar = (subtotalSar * combinedDiscountPercent) / 100;
  const shippingMultiplier = getRegionShippingMultiplier(country);
  const shippingSar = carrierInfo.cost * shippingMultiplier;
  const totalSar = Math.max(0, subtotalSar - discountSar + shippingSar);

  const catalog = await getActiveCurrencyCatalog();
  const reqCurr = (params.requestedCurrency || "").trim().toUpperCase();
  const currency = reqCurr && catalog.rateMap[reqCurr] ? reqCurr : catalog.baseCurrency;

  const convert = (sar: number) =>
    roundMoney(convertWithCatalog(sar, "SAR", currency, catalog), currency);

  const liveGateway = await prisma.paymentGateway.findFirst({
    where: { isEnabled: true, isTestMode: false },
    select: { id: true, code: true },
  });

  return {
    material,
    quantity,
    country,
    carrier: carrierInfo.code,
    currency,
    unitPrice: convert(unitPriceSar),
    materialSurcharge: convert(surchargeSar),
    subtotal: convert(subtotalSar),
    bulkDiscountPercent,
    couponCode: couponResult.code,
    couponDiscountPercent: couponResult.percent,
    couponError: couponResult.error,
    discountAmount: convert(discountSar),
    shippingCost: convert(shippingSar),
    totalAmount: convert(totalSar),
    unitPriceSar,
    shippingSar,
    discountSar,
    totalSar,
    liveGatewayAvailable: Boolean(liveGateway),
  };
}
