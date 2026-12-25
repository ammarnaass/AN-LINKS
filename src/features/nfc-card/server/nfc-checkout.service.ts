import { prisma } from "@/shared/db";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import { getNfcProductConfigState } from "./nfc-product-config.service";
import { computeNfcOrderQuote, resolveProgrammedUrl } from "./nfc-pricing.service";
import {
  buildNfcDesignSnapshot,
  resolveCarrierInfo,
} from "./nfc-fulfillment.helper";
import {
  asTrimmed,
  parseNfcCheckoutFields,
  validateNfcCheckoutRequiredFields,
} from "./nfc-checkout.request.helper";
import {
  resolveCheckoutProductOptions,
  validateNfcCardAvailability,
  validateNfcOrderingEnabled,
} from "./nfc-checkout.validation.helper";
import { validateNfcCheckoutQuote } from "./nfc-checkout.quote.helper";
import { findLivePaymentGateway } from "./nfc-checkout.gateway.service";
import { submitLiveGatewayOrder } from "./nfc-checkout.live-order.service";
import { submitSandboxNfcOrder } from "./nfc-checkout.sandbox.helper";

/** Validates NFC shipping payload, live product config, quote integrity, idempotency & initiates PSP/sandbox order. */
export async function submitNfcCardOrder(params: {
  userId: string;
  userEmail?: string | null;
  reqLocale: Locale;
  origin: string;
  body: Record<string, unknown>;
  t: ReturnType<typeof getCommerceExtraApiCopy>;
}) {
  const { userId, userEmail, reqLocale, origin, body, t } = params;
  const fields = parseNfcCheckoutFields(body);
  const requiredError = validateNfcCheckoutRequiredFields(fields, t);
  if (requiredError) return requiredError;

  const { config: productConfig, configVersion } = await getNfcProductConfigState({ strictDb: true });
  const orderingError = validateNfcOrderingEnabled(productConfig);
  if (orderingError) return orderingError;

  const options = resolveCheckoutProductOptions(body, productConfig);
  if ("status" in options) return options;
  const { country, carrierCfg } = options;

  if (fields.idempotencyKey) {
    const existing = await prisma.nfcCardOrder.findFirst({ where: { userId, idempotencyKey: fields.idempotencyKey } });
    if (existing) return { status: 200, payload: { success: true, deduplicated: true, order: existing } };
  }

  if (typeof body.cardId === "string" && body.cardId.trim()) {
    const ownedCard = await prisma.nfcCard.findFirst({ where: { id: body.cardId.trim(), userId }, select: { id: true } });
    if (!ownedCard) return { status: 403, payload: { success: false, error: t.nfcForbiddenCard } };
  }

  const cardDto = await getOrCreateUserNfcCard(userId);
  const cardError = validateNfcCardAvailability(cardDto, productConfig);
  if (cardError) return cardError;

  const designSnapshot = buildNfcDesignSnapshot(cardDto);
  const programmedUrl = resolveProgrammedUrl(cardDto);
  const carrierInfo = resolveCarrierInfo(carrierCfg.code);
  const catalog = await getActiveCurrencyCatalog();
  const requestedCurrency = asTrimmed(body.currency).toUpperCase();

  const quote = await computeNfcOrderQuote({
    material: cardDto.material,
    quantity: body.quantity,
    country,
    carrier: carrierCfg.code,
    couponCode: fields.couponCode || undefined,
    requestedCurrency: requestedCurrency || undefined,
    userId,
    locale: reqLocale,
    catalog,
    productConfig,
    configVersion,
  });

  const quoteError = validateNfcCheckoutQuote({
    couponCode: fields.couponCode,
    body,
    quote,
    configVersion,
    cardMaterial: cardDto.material,
  });
  if (quoteError) return quoteError;

  const liveGateway = await findLivePaymentGateway(quote.currency, catalog.baseCurrency);
  if (liveGateway) {
    return submitLiveGatewayOrder({
      userId,
      userEmail,
      reqLocale,
      origin,
      t,
      fields,
      country,
      carrierCfg,
      carrierInfo,
      cardDto,
      designSnapshot,
      programmedUrl,
      liveGateway,
      catalog,
      quote,
      productConfig,
    });
  }

  return submitSandboxNfcOrder({
    userId,
    t,
    fields,
    country,
    carrierCfg,
    cardDto,
    quote,
  });
}
