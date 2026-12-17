export type NfcPhotoSource = "profile" | "custom";
export type NfcPhotoSize = "sm" | "md" | "lg";
export type NfcPhotoShape = "circle" | "rounded" | "square";
export type NfcPhotoFit = "cover" | "contain";
export type NfcPhotoPosition = "auto" | "start" | "center" | "end" | "top";

export type NfcSurfaceFillMode = "preset" | "solid" | "gradient";

export interface NfcSurfaceFill {
  mode: NfcSurfaceFillMode;
  color1: string;
  color2: string;
  angle: number;
}

export type NfcFontPreset = "cairo" | "tajawal" | "ibm_plex" | "inter" | "mono";
export type NfcTitleSize = "sm" | "md" | "lg";
export type NfcTextAlign = "auto" | "start" | "center" | "end";
export type NfcQrSize = "sm" | "md" | "lg";

/** Extensible v1 visual configuration persisted inside NfcCard.designConfig. */
export interface NfcDesignConfig {
  v: 1;
  photoSource: NfcPhotoSource;
  customPhotoUrl: string | null;
  photoSize: NfcPhotoSize;
  photoShape: NfcPhotoShape;
  photoFit: NfcPhotoFit;
  photoPosition: NfcPhotoPosition;
  frontBg: NfcSurfaceFill;
  backBg: NfcSurfaceFill;
  frontTextColor: string | null;
  backTextColor: string | null;
  patternOpacity: number;
  showChip: boolean | null;
  fontFamily: NfcFontPreset;
  titleSize: NfcTitleSize;
  textAlign: NfcTextAlign;
  showBrandLogo: boolean;
  showCardDomain: boolean;
  qrSize: NfcQrSize;
  backPrompt: string;
}

export interface PartialNfcDesignConfig {
  v?: 1;
  photoSource?: NfcPhotoSource;
  customPhotoUrl?: string | null;
  photoSize?: NfcPhotoSize;
  photoShape?: NfcPhotoShape;
  photoFit?: NfcPhotoFit;
  photoPosition?: NfcPhotoPosition;
  frontBg?: Partial<NfcSurfaceFill>;
  backBg?: Partial<NfcSurfaceFill>;
  frontTextColor?: string | null;
  backTextColor?: string | null;
  patternOpacity?: number;
  showChip?: boolean | null;
  fontFamily?: NfcFontPreset;
  titleSize?: NfcTitleSize;
  textAlign?: NfcTextAlign;
  showBrandLogo?: boolean;
  showCardDomain?: boolean;
  qrSize?: NfcQrSize;
  backPrompt?: string;
}
