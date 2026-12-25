import type { NfcDesignConfig, PartialNfcDesignConfig } from "./nfc-design-config.types";
import type {
  NfcCardMaterial,
  NfcCardOrientation,
  NfcCardPattern,
  NfcCardShape,
  NfcTargetMode,
} from "./nfc-presets.types";

export * from "./nfc-design-config.types";
export * from "./nfc-presets.types";

export interface NfcCardConfigDTO {
  id: string;
  cardCode: string;
  nfcTapUrl: string;
  qrScanUrl: string;
  username: string;
  avatarUrl: string | null;
  isEnabled: boolean;
  cardTitle: string;
  cardSubtitle: string;
  material: NfcCardMaterial;
  orientation: NfcCardOrientation;
  accentColor: string;
  customBgColor: string;
  customTextColor: string;
  cardShape: NfcCardShape;
  cardPattern: NfcCardPattern;
  showAvatar: boolean;
  showNfcIcon: boolean;
  showQrOnBack: boolean;
  showBarcodeOnBack: boolean;
  targetMode: NfcTargetMode;
  customTargetUrl: string;
  vcardPhone: string;
  vcardEmail: string;
  vcardCompany: string;
  qrForeground: string;
  qrBackground: string;
  barcodeValue: string;
  tapCount: number;
  qrScanCount: number;
  lastTappedAt: string | null;
  qrSvgMarkup: string;
  qrPngDataUrl: string;
  designConfig?: NfcDesignConfig;
}

export interface UpdateNfcCardInput {
  isEnabled?: boolean;
  cardTitle?: string;
  cardSubtitle?: string;
  material?: NfcCardMaterial;
  orientation?: NfcCardOrientation;
  accentColor?: string;
  customBgColor?: string;
  customTextColor?: string;
  cardShape?: NfcCardShape;
  cardPattern?: NfcCardPattern;
  showAvatar?: boolean;
  showNfcIcon?: boolean;
  showQrOnBack?: boolean;
  showBarcodeOnBack?: boolean;
  targetMode?: NfcTargetMode;
  customTargetUrl?: string;
  vcardPhone?: string;
  vcardEmail?: string;
  vcardCompany?: string;
  qrForeground?: string;
  qrBackground?: string;
  barcodeValue?: string;
  designConfig?: PartialNfcDesignConfig;
}
