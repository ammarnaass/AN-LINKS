import { resolveNfcDesignConfig, type NfcCardConfigDTO, type NfcDesignSnapshot } from "@/features/nfc-card";

/** Convert a stored NFC order design snapshot into an editable/exportable card config DTO. */
export function snapshotToCardDto(snap: NfcDesignSnapshot): NfcCardConfigDTO {
  const designConfig = resolveNfcDesignConfig(snap.designConfig, {
    material: snap.material,
    customBgColor: snap.customBgColor,
    customTextColor: snap.customTextColor,
    cardPattern: snap.cardPattern,
  });

  return {
    id: snap.cardCode,
    cardCode: snap.cardCode,
    nfcTapUrl: snap.nfcTapUrl,
    qrScanUrl: snap.qrScanUrl,
    username: snap.username,
    avatarUrl: snap.avatarUrl,
    isEnabled: true,
    cardTitle: snap.cardTitle,
    cardSubtitle: snap.cardSubtitle,
    material: snap.material,
    orientation: snap.orientation,
    accentColor: snap.accentColor,
    customBgColor: snap.customBgColor,
    customTextColor: snap.customTextColor,
    cardShape: snap.cardShape,
    cardPattern: snap.cardPattern,
    showAvatar: snap.showAvatar,
    showNfcIcon: snap.showNfcIcon,
    showQrOnBack: snap.showQrOnBack,
    showBarcodeOnBack: snap.showBarcodeOnBack,
    targetMode: snap.targetMode || "BIO_PAGE",
    customTargetUrl: snap.customTargetUrl || "",
    vcardPhone: "",
    vcardEmail: "",
    vcardCompany: "",
    qrForeground: snap.qrForeground,
    qrBackground: snap.qrBackground,
    barcodeValue: snap.barcodeValue,
    tapCount: 0,
    qrScanCount: 0,
    lastTappedAt: null,
    qrSvgMarkup: "",
    qrPngDataUrl: "",
    designConfig,
  };
}
