import type {
  NfcFontPreset,
  NfcTextAlign,
  NfcTitleSize,
} from "../types/nfc-design-config.types";

export interface NfcFontPresetSpec {
  key: NfcFontPreset;
  domStack: string;
  svgStack: string;
}

export const NFC_FONT_PRESETS: Record<NfcFontPreset, NfcFontPresetSpec> = {
  cairo: {
    key: "cairo",
    domStack: "var(--font-cairo), 'Cairo', Arial, sans-serif",
    svgStack: "Cairo, Arial, sans-serif",
  },
  tajawal: {
    key: "tajawal",
    domStack: "'Tajawal', var(--font-cairo), Arial, sans-serif",
    svgStack: "Tajawal, Cairo, Arial, sans-serif",
  },
  ibm_plex: {
    key: "ibm_plex",
    domStack: "'IBM Plex Sans Arabic', var(--font-cairo), Arial, sans-serif",
    svgStack: "'IBM Plex Sans Arabic', Cairo, Arial, sans-serif",
  },
  inter: {
    key: "inter",
    domStack: "'Inter', system-ui, Arial, sans-serif",
    svgStack: "Inter, system-ui, Arial, sans-serif",
  },
  mono: {
    key: "mono",
    domStack: "ui-monospace, 'SFMono-Regular', monospace",
    svgStack: "ui-monospace, 'Courier New', monospace",
  },
};

export interface NfcTitleScaleSpec {
  domTitleClass: string;
  domSubtitleClass: string;
  svgTitlePx: { horizontal: number; vertical: number };
  svgSubtitlePx: number;
}

export const NFC_TITLE_SCALES: Record<NfcTitleSize, NfcTitleScaleSpec> = {
  sm: {
    domTitleClass: "text-sm",
    domSubtitleClass: "text-[11px]",
    svgTitlePx: { horizontal: 34, vertical: 30 },
    svgSubtitlePx: 20,
  },
  md: {
    domTitleClass: "text-base",
    domSubtitleClass: "text-xs",
    svgTitlePx: { horizontal: 40, vertical: 36 },
    svgSubtitlePx: 24,
  },
  lg: {
    domTitleClass: "text-xl",
    domSubtitleClass: "text-sm",
    svgTitlePx: { horizontal: 48, vertical: 42 },
    svgSubtitlePx: 27,
  },
};

export function resolveDomTextAlignClass(
  align: NfcTextAlign,
  isStackedCenter: boolean
): string {
  if (align === "center") return "text-center";
  if (align === "start") return "text-start";
  if (align === "end") return "text-end";
  return isStackedCenter ? "text-center" : "text-start";
}

export function resolveSvgTextAnchor(
  align: NfcTextAlign,
  isStackedCenter: boolean,
  sideDir: "rtl" | "ltr" = "rtl"
): "start" | "middle" | "end" {
  if (align === "center") return "middle";
  if (align === "start") return sideDir === "rtl" ? "end" : "start";
  if (align === "end") return sideDir === "rtl" ? "start" : "end";
  if (isStackedCenter) return "middle";
  return sideDir === "rtl" ? "end" : "start";
}
