import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type {
  CreateNfcOrderInput,
  NfcOrderQuote,
} from "../types/nfc-orders.types";
import type {
  NfcCheckoutCopy,
  NfcCheckoutFields,
} from "./nfc-checkout.request.helper";
import { createNfcCardOrder } from "./nfc-order-creation.service";

export async function submitSandboxNfcOrder(params: {
  userId: string;
  t: NfcCheckoutCopy;
  fields: NfcCheckoutFields;
  country: string;
  carrierCfg: NfcProductConfig["carriers"][number];
  cardDto: NfcCardConfigDTO;
  quote: NfcOrderQuote;
}) {
  const { userId, t, fields, country, carrierCfg, cardDto, quote } = params;
  const {
    recipientName,
    phoneNumber,
    city,
    district,
    streetAddress,
    postalCode,
    orderNotes,
    idempotencyKey,
  } = fields;

  const isProdEnv = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  if (isProdEnv && (process.env.VERCEL_ENV === "production" || process.env.ALLOW_NFC_SANDBOX_CHECKOUT !== "true")) {
    return { status: 402, payload: { success: false, error: t.nfcLiveGatewayReq } };
  }

  const order = await createNfcCardOrder(
    userId,
    {
      cardId: cardDto.id, recipientName, phoneNumber, country, city, district: district || undefined,
      streetAddress, postalCode: postalCode || undefined, carrier: carrierCfg.code as CreateNfcOrderInput["carrier"],
      quantity: quote.quantity, couponCode: quote.couponCode || undefined, orderNotes: orderNotes || undefined,
      currency: quote.currency, idempotencyKey: idempotencyKey || undefined,
    },
    { cardDto, quote }
  );
  return { status: 201, payload: { success: true, order } };
}
