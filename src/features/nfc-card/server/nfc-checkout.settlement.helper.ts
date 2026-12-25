import {
  convertWithCatalog,
  getActiveCurrencyCatalog,
} from "@/shared/server/currency-catalog.server";
import { roundMoney } from "@/shared/lib/money";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcOrderQuote } from "../types/nfc-orders.types";

export type NfcCurrencyCatalog = Awaited<ReturnType<typeof getActiveCurrencyCatalog>>;

export interface NfcLiveSettlementSnapshot {
  settlementCurrency: string;
  unitConverted: number;
  discountConverted: number;
  shippingConverted: number;
  settlementTotal: number;
  baseAmountSnapshot: number;
  fxRateApplied: number;
}

export function computeNfcLiveSettlement(params: {
  quote: NfcOrderQuote;
  productConfig: NfcProductConfig;
  liveGateway: { supportedCurrencies: string[] };
  catalog: NfcCurrencyCatalog;
}): NfcLiveSettlementSnapshot {
  const { quote, productConfig, liveGateway, catalog } = params;
  const presentmentCurrency = quote.currency;
  const refCurr = productConfig.referenceCurrency || "SAR";
  const gwSupported = liveGateway.supportedCurrencies || [];
  const settlementCurrency =
    gwSupported.length === 0 || gwSupported.includes(presentmentCurrency)
      ? presentmentCurrency
      : catalog.baseCurrency;

  const unitConverted = roundMoney(convertWithCatalog(quote.unitPriceSar, refCurr, settlementCurrency, catalog), settlementCurrency);
  const subtotalConverted = roundMoney(unitConverted * quote.quantity, settlementCurrency);
  const pct = quote.appliedDiscountSource === "coupon" ? quote.couponDiscountPercent : quote.appliedDiscountSource === "bulk" ? quote.bulkDiscountPercent : 0;
  const discountConverted = roundMoney((subtotalConverted * pct) / 100, settlementCurrency);
  const shippingConverted = roundMoney(convertWithCatalog(quote.shippingSar, refCurr, settlementCurrency, catalog), settlementCurrency);
  const settlementTotal = roundMoney(Math.max(0, subtotalConverted - discountConverted + shippingConverted), settlementCurrency);
  const baseAmountSnapshot = roundMoney(convertWithCatalog(quote.totalSar, refCurr, catalog.baseCurrency, catalog), catalog.baseCurrency);
  const fxRateApplied = catalog.numericRateMap[settlementCurrency] || 1.0;

  return {
    settlementCurrency,
    unitConverted,
    discountConverted,
    shippingConverted,
    settlementTotal,
    baseAmountSnapshot,
    fxRateApplied,
  };
}
