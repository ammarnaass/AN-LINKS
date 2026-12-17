import type {
  NfcDesignConfig,
  PartialNfcDesignConfig,
} from "./nfc-design-config.types";

export type {
  NfcDesignConfig,
  NfcFontPreset,
  NfcPhotoFit,
  NfcPhotoPosition,
  NfcPhotoShape,
  NfcPhotoSize,
  NfcPhotoSource,
  NfcQrSize,
  NfcSurfaceFill,
  NfcSurfaceFillMode,
  NfcTextAlign,
  NfcTitleSize,
  PartialNfcDesignConfig,
} from "./nfc-design-config.types";

export type NfcCardMaterial =
  | "matte_black"
  | "brushed_metal"
  | "emerald_glass"
  | "pearl_minimal"
  | "royal_gold"
  | "custom";

export type NfcCardOrientation = "horizontal" | "vertical";
export type NfcCardShape = "rounded" | "pill" | "sharp";
export type NfcCardPattern = "glow" | "chip" | "grid" | "waves" | "none";
export type NfcTargetMode = "BIO_PAGE" | "DIRECT_URL" | "VCARD";

export interface NfcCardMaterialPreset {
  key: NfcCardMaterial;
  labelAr: string;
  bgClass: string;
  textClass: string;
  mutedClass: string;
  borderClass: string;
  previewSwatch: string;
}

export const NFC_CARD_MATERIALS: NfcCardMaterialPreset[] = [
  {
    key: "matte_black",
    labelAr: "أسود مطفي فاخر",
    bgClass: "bg-gradient-to-br from-zinc-900 via-neutral-950 to-black",
    textClass: "text-white",
    mutedClass: "text-zinc-400",
    borderClass: "border-white/15",
    previewSwatch: "#18181b",
  },
  {
    key: "brushed_metal",
    labelAr: "معدني تيتانيوم",
    bgClass: "bg-gradient-to-br from-slate-700 via-slate-800 to-slate-950",
    textClass: "text-slate-50",
    mutedClass: "text-slate-300",
    borderClass: "border-slate-400/30",
    previewSwatch: "#334155",
  },
  {
    key: "emerald_glass",
    labelAr: "زجاج زمردي",
    bgClass: "bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950",
    textClass: "text-emerald-50",
    mutedClass: "text-emerald-200/75",
    borderClass: "border-emerald-400/30",
    previewSwatch: "#064e3b",
  },
  {
    key: "pearl_minimal",
    labelAr: "لؤلؤي فاتح",
    bgClass: "bg-gradient-to-br from-stone-50 via-white to-slate-100",
    textClass: "text-slate-900",
    mutedClass: "text-slate-600",
    borderClass: "border-slate-300",
    previewSwatch: "#f8fafc",
  },
  {
    key: "royal_gold",
    labelAr: "ذهبي ملكي",
    bgClass: "bg-gradient-to-br from-amber-950 via-stone-900 to-neutral-950",
    textClass: "text-amber-50",
    mutedClass: "text-amber-200/80",
    borderClass: "border-amber-400/40",
    previewSwatch: "#78350f",
  },
  {
    key: "custom",
    labelAr: "لون مخصص حر",
    bgClass: "",
    textClass: "",
    mutedClass: "opacity-75",
    borderClass: "border-white/20",
    previewSwatch: "linear-gradient(135deg,#0ea5e9,#10b981)",
  },
];

export type NfcMaterialOption = NfcCardMaterialPreset;

export interface NfcCardShapeOption {
  key: NfcCardShape;
  labelAr: string;
  radiusClass: string;
}

export const NFC_CARD_SHAPES: NfcCardShapeOption[] = [
  { key: "rounded", labelAr: "زوايا قياسية (CR80)", radiusClass: "rounded-2xl" },
  { key: "pill", labelAr: "دائرية ناعمة", radiusClass: "rounded-[28px]" },
  { key: "sharp", labelAr: "حادة هندسية", radiusClass: "rounded-md" },
];

export const NFC_CARD_PATTERNS: { key: NfcCardPattern; labelAr: string }[] = [
  { key: "glow", labelAr: "توهج محيطي" },
  { key: "chip", labelAr: "شريحة ذكية" },
  { key: "grid", labelAr: "شبكة تقنية" },
  { key: "waves", labelAr: "موجات" },
  { key: "none", labelAr: "بسيط سادة" },
];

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
