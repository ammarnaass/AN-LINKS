import type { Locale } from "@/shared/i18n";
import { getUserNfcOrders } from "./nfc-order-user.service";
import { getNfcProductConfigState } from "./nfc-product-config.service";

type NfcProductConfigState = Awaited<ReturnType<typeof getNfcProductConfigState>>;

function mapEnabledCarriers(cfg: NfcProductConfigState["config"], locale: Locale) {
  return cfg.carriers.filter((c) => c.isEnabled).map((c) => ({
    code: c.code,
    nameAr: c.nameAr,
    nameEn: c.nameEn,
    nameFr: c.nameFr,
    cost: c.cost,
    currency: cfg.referenceCurrency,
    estimatedDays: locale === "en" ? c.estimatedDaysEn : locale === "fr" ? c.estimatedDaysFr : c.estimatedDaysAr,
    estimatedDaysEn: c.estimatedDaysEn,
    estimatedDaysFr: c.estimatedDaysFr,
    trackingBaseUrl: c.trackingBaseUrl,
  }));
}

function mapEnabledShippingCountries(cfg: NfcProductConfigState["config"]) {
  return cfg.countries.filter((c) => c.isEnabled).map((c) => ({
    code: c.code,
    labelAr: c.labelAr,
    labelEn: c.labelEn,
    labelFr: c.labelFr,
    shippingMultiplier: c.shippingMultiplier,
  }));
}

/** Builds the authenticated user's NFC orders list plus product config metadata. */
export async function buildUserNfcOrdersPayload(userId: string, locale: Locale) {
  const [orders, productState] = await Promise.all([
    getUserNfcOrders(userId),
    getNfcProductConfigState({ strictDb: false }),
  ]);
  const cfg = productState.config;
  return {
    success: true,
    orders,
    baseCardPrice: cfg.baseCardPrice,
    referenceCurrency: cfg.referenceCurrency,
    configVersion: productState.configVersion,
    productConfig: cfg,
    carrierOptions: mapEnabledCarriers(cfg, locale),
    shippingCountries: mapEnabledShippingCountries(cfg),
  };
}
