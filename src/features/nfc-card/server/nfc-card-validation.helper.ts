import type { NfcCardConfigDTO, NfcTargetMode, UpdateNfcCardInput } from "../types/nfc.types";
import { mergeNfcDesignConfig } from "../utils/nfc-design-config.schema";
import { validateNfcRedirectUrl } from "./nfc-scan.service";
import { getNfcProductConfigState } from "./nfc-product-config.service";
import {
  assertOptionalString,
  sanitizeHexColor,
  VALID_NFC_MATERIALS,
  VALID_NFC_MODES,
  VALID_NFC_ORIENTATIONS,
  VALID_NFC_PATTERNS,
  VALID_NFC_SHAPES,
} from "./nfc-card.mapper";

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validate, sanitize, and merge an NFC card update payload against the current card state. */
export async function buildNfcCardUpdateData(
  current: NfcCardConfigDTO,
  input: UpdateNfcCardInput
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("بيانات تحديث البطاقة غير صالحة");
  }

  const nextMode =
    typeof input.targetMode === "string" && VALID_NFC_MODES.has(input.targetMode)
      ? (input.targetMode as NfcTargetMode)
      : current.targetMode;

  const rawCustomUrl = assertOptionalString(input.customTargetUrl, "customTargetUrl");
  let nextCustomUrl = rawCustomUrl !== undefined ? rawCustomUrl.trim() : current.customTargetUrl;
  if (nextMode === "DIRECT_URL" || (rawCustomUrl !== undefined && nextCustomUrl.length > 0)) {
    nextCustomUrl = validateNfcRedirectUrl(nextCustomUrl);
  }

  const rawTitle = assertOptionalString(input.cardTitle, "cardTitle");
  const nextTitle =
    rawTitle !== undefined
      ? rawTitle.trim().slice(0, 80) || current.cardTitle
      : current.cardTitle;

  const rawSubtitle = assertOptionalString(input.cardSubtitle, "cardSubtitle");
  const nextSubtitle =
    rawSubtitle !== undefined ? rawSubtitle.trim().slice(0, 120) : current.cardSubtitle;

  const rawBarcode = assertOptionalString(input.barcodeValue, "barcodeValue");
  const nextBarcode =
    rawBarcode !== undefined
      ? rawBarcode.replace(/[^\x20-\x7e]/g, "").trim().slice(0, 32) || current.barcodeValue
      : current.barcodeValue;

  const rawPhone = assertOptionalString(input.vcardPhone, "vcardPhone");
  const nextPhone = rawPhone !== undefined ? rawPhone.trim().slice(0, 30) : current.vcardPhone;

  const rawEmail = assertOptionalString(input.vcardEmail, "vcardEmail");
  const nextEmail = rawEmail !== undefined ? rawEmail.trim().slice(0, 120) : current.vcardEmail;
  if (rawEmail !== undefined && nextEmail.length > 0 && !SIMPLE_EMAIL_REGEX.test(nextEmail)) {
    throw new Error("صيغة البريد الإلكتروني لبطاقة جهة الاتصال غير صالحة");
  }

  const rawCompany = assertOptionalString(input.vcardCompany, "vcardCompany");
  const nextCompany = rawCompany !== undefined ? rawCompany.trim().slice(0, 100) : current.vcardCompany;

  const nextMaterial =
    typeof input.material === "string" && VALID_NFC_MATERIALS.has(input.material)
      ? input.material
      : current.material;
  if (nextMaterial !== current.material) {
    const { config } = await getNfcProductConfigState({ strictDb: false });
    const matCfg = config.materials.find((m) => m.key === nextMaterial);
    if (matCfg && !matCfg.isEnabled) {
      throw new Error("هذه الخامة غير متاحة حالياً للاختيار الجديد");
    }
  }

  const nextCustomBg = sanitizeHexColor(input.customBgColor, current.customBgColor);
  const nextCustomText = sanitizeHexColor(input.customTextColor, current.customTextColor);
  const nextPattern =
    typeof input.cardPattern === "string" && VALID_NFC_PATTERNS.has(input.cardPattern)
      ? input.cardPattern
      : current.cardPattern;

  const nextDesignConfig = mergeNfcDesignConfig(current.designConfig, input.designConfig, {
    material: nextMaterial,
    customBgColor: nextCustomBg,
    customTextColor: nextCustomText,
    cardPattern: nextPattern,
  });

  return {
    isEnabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : current.isEnabled,
    cardTitle: nextTitle,
    cardSubtitle: nextSubtitle,
    material: nextMaterial,
    orientation:
      typeof input.orientation === "string" && VALID_NFC_ORIENTATIONS.has(input.orientation)
        ? input.orientation
        : current.orientation,
    accentColor: sanitizeHexColor(input.accentColor, current.accentColor),
    customBgColor: nextCustomBg,
    customTextColor: nextCustomText,
    cardShape:
      typeof input.cardShape === "string" && VALID_NFC_SHAPES.has(input.cardShape)
        ? input.cardShape
        : current.cardShape,
    cardPattern: nextPattern,
    showAvatar: input.showAvatar !== undefined ? Boolean(input.showAvatar) : current.showAvatar,
    showNfcIcon: input.showNfcIcon !== undefined ? Boolean(input.showNfcIcon) : current.showNfcIcon,
    showQrOnBack: input.showQrOnBack !== undefined ? Boolean(input.showQrOnBack) : current.showQrOnBack,
    showBarcodeOnBack:
      input.showBarcodeOnBack !== undefined ? Boolean(input.showBarcodeOnBack) : current.showBarcodeOnBack,
    targetMode: nextMode,
    customTargetUrl: nextCustomUrl || null,
    vcardPhone: nextPhone,
    vcardEmail: nextEmail,
    vcardCompany: nextCompany,
    qrForeground: sanitizeHexColor(input.qrForeground, current.qrForeground),
    qrBackground: sanitizeHexColor(input.qrBackground, current.qrBackground),
    barcodeValue: nextBarcode,
    designConfig: nextDesignConfig as object,
  };
}
