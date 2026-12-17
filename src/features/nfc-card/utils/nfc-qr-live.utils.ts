import QRCode from "qrcode";
import type { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";

/** Generates SVG and PNG live previews for the NFC card studio. */
export async function generateLiveQrAssets(
  qrScanUrl: string,
  qrForeground: string,
  qrBackground: string
): Promise<[string, string]> {
  return Promise.all([
    QRCode.toString(qrScanUrl, {
      type: "svg",
      margin: 1,
      width: 240,
      color: { dark: qrForeground, light: qrBackground },
      errorCorrectionLevel: "Q",
    }),
    QRCode.toDataURL(qrScanUrl, {
      margin: 2,
      width: 512,
      color: { dark: qrForeground, light: qrBackground },
      errorCorrectionLevel: "Q",
    }),
  ]);
}

/** Extracts mutable studio fields from the NFC card DTO for save requests. */
export function buildNfcCardSavePayload(card: NfcCardConfigDTO): UpdateNfcCardInput {
  return {
    isEnabled: card.isEnabled,
    cardTitle: card.cardTitle,
    cardSubtitle: card.cardSubtitle,
    material: card.material,
    orientation: card.orientation,
    accentColor: card.accentColor,
    customBgColor: card.customBgColor,
    customTextColor: card.customTextColor,
    cardShape: card.cardShape,
    cardPattern: card.cardPattern,
    showAvatar: card.showAvatar,
    showNfcIcon: card.showNfcIcon,
    showQrOnBack: card.showQrOnBack,
    showBarcodeOnBack: card.showBarcodeOnBack,
    targetMode: card.targetMode,
    customTargetUrl: card.customTargetUrl,
    vcardPhone: card.vcardPhone,
    vcardEmail: card.vcardEmail,
    vcardCompany: card.vcardCompany,
    qrForeground: card.qrForeground,
    qrBackground: card.qrBackground,
    barcodeValue: card.barcodeValue,
    designConfig: card.designConfig,
  };
}
