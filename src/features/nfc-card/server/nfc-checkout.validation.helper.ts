import type {
  NfcCarrierProductConfig,
  NfcProductConfig,
} from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import {
  asTrimmed,
  type NfcCheckoutFailure,
} from "./nfc-checkout.request.helper";

export function validateNfcOrderingEnabled(
  productConfig: NfcProductConfig
): NfcCheckoutFailure | null {
  if (!productConfig.isOrderingEnabled) {
    return { status: 403, payload: { success: false, code: "ORDERING_DISABLED", error: "Physical NFC ordering is currently paused" } };
  }
  return null;
}

export function resolveCheckoutProductOptions(
  body: Record<string, unknown>,
  productConfig: NfcProductConfig
): { country: string; carrierCfg: NfcCarrierProductConfig } | NfcCheckoutFailure {
  const rawCountry = asTrimmed(body.country).toUpperCase();
  const countryCfg = rawCountry
    ? productConfig.countries.find((c) => c.code === rawCountry)
    : productConfig.countries.find((c) => c.isEnabled);
  if (!countryCfg || !countryCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "COUNTRY_DISABLED", error: "Selected shipping country is unavailable" } };
  }
  const country = countryCfg.code;

  const rawCarrier = asTrimmed(body.carrier).toUpperCase();
  const carrierCfg = rawCarrier
    ? productConfig.carriers.find((c) => c.code === rawCarrier)
    : productConfig.carriers.find((c) => c.isEnabled);
  if (!carrierCfg || !carrierCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "CARRIER_DISABLED", error: "Selected shipping carrier is unavailable" } };
  }

  if (body.quantity !== undefined) {
    const q = Number(body.quantity);
    if (!Number.isInteger(q) || q < productConfig.minQuantity || q > productConfig.maxQuantity) {
      return {
        status: 400,
        payload: { success: false, error: `Quantity must be between ${productConfig.minQuantity} and ${productConfig.maxQuantity}` },
      };
    }
  }

  return { country, carrierCfg };
}

export function validateNfcCardAvailability(
  cardDto: NfcCardConfigDTO,
  productConfig: NfcProductConfig
): NfcCheckoutFailure | null {
  const matCfg = productConfig.materials.find((m) => m.key === cardDto.material);
  if (!matCfg || !matCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "MATERIAL_DISABLED", error: "Selected card material is currently unavailable" } };
  }
  if (!productConfig.allowedShapes.includes(cardDto.cardShape)) {
    return { status: 409, payload: { success: false, code: "SHAPE_DISABLED", error: "Selected card shape is currently unavailable" } };
  }
  if (!productConfig.allowedOrientations.includes(cardDto.orientation)) {
    return { status: 409, payload: { success: false, code: "ORIENTATION_DISABLED", error: "Selected card orientation is currently unavailable" } };
  }
  return null;
}
