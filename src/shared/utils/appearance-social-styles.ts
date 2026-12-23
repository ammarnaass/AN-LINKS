import type React from "react";
import type {
  AppearanceConfig,
  BioSocialColorMode,
  BioSocialIconShape,
  BioSocialIconSize,
} from "../types/appearance-config.types";
import { hexToRgba } from "./appearance-contrast.utils";

const SHAPE_CLASS: Record<BioSocialIconShape, string> = {
  circle: "rounded-full",
  rounded: "rounded-xl",
  square: "rounded-none",
  pill: "rounded-full px-3",
};

const BIO_SIZE_CLASS: Record<BioSocialIconSize, { box: string; icon: string }> = {
  sm: { box: "w-8 h-8", icon: "w-3.5 h-3.5" },
  md: { box: "w-10 h-10", icon: "w-4 h-4" },
  lg: { box: "w-12 h-12", icon: "w-5 h-5" },
};

const PHONE_SIZE_CLASS: Record<BioSocialIconSize, { box: string; icon: string }> = {
  sm: { box: "w-6 h-6", icon: "w-3 h-3" },
  md: { box: "w-7 h-7", icon: "w-3.5 h-3.5" },
  lg: { box: "w-8 h-8", icon: "w-4 h-4" },
};

export const SOCIAL_BRAND_COLORS: Record<string, string> = {
  instagram: "#E4405F",
  tiktok: "#00F2EA",
  youtube: "#FF0000",
  x: "#E5E7EB",
  twitter: "#1DA1F2",
  linkedin: "#0A66C2",
  github: "#F3F4F6",
  snapchat: "#FFFC00",
  whatsapp: "#25D366",
  telegram: "#26A5E4",
  facebook: "#1877F2",
  twitch: "#9146FF",
  discord: "#5865F2",
  behance: "#1769FF",
  dribbble: "#EA4C89",
  spotify: "#1DB954",
  pinterest: "#BD081C",
  email: "#38BDF8",
  website: "#10B981",
};

export interface ResolvedSocialBarStyles {
  shapeClass: string;
  bioBoxClass: string;
  bioIconClass: string;
  phoneBoxClass: string;
  phoneIconClass: string;
  colorMode: BioSocialColorMode;
  getItemStyle: (network: string) => React.CSSProperties | undefined;
}

export function resolveSocialBarStyles(
  config: AppearanceConfig,
  accentColor?: string | null
): ResolvedSocialBarStyles {
  const accent = accentColor || "#4edea3";
  const bioDims = BIO_SIZE_CLASS[config.socialIconSize];
  const phoneDims = PHONE_SIZE_CLASS[config.socialIconSize];
  const shapeClass = SHAPE_CLASS[config.socialIconShape];

  const getItemStyle = (network: string): React.CSSProperties | undefined => {
    if (config.socialIconColorMode === "theme") return undefined;
    if (config.socialIconColorMode === "monochrome") {
      return {
        color: "#ffffff",
        backgroundColor: hexToRgba("#ffffff", 12),
        borderColor: hexToRgba("#ffffff", 24),
      };
    }
    if (config.socialIconColorMode === "accent") {
      return {
        color: accent,
        backgroundColor: hexToRgba(accent, 14),
        borderColor: hexToRgba(accent, 32),
      };
    }
    const brand = SOCIAL_BRAND_COLORS[network.toLowerCase().trim()] || accent;
    return {
      color: brand,
      backgroundColor: hexToRgba(brand, 15),
      borderColor: hexToRgba(brand, 35),
    };
  };

  return {
    shapeClass,
    bioBoxClass: config.socialIconShape === "pill" ? `h-9 min-w-[2.5rem] ${bioDims.box.split(" ")[1] || ""}` : bioDims.box,
    bioIconClass: bioDims.icon,
    phoneBoxClass: config.socialIconShape === "pill" ? "h-7 min-w-[2rem]" : phoneDims.box,
    phoneIconClass: phoneDims.icon,
    colorMode: config.socialIconColorMode,
    getItemStyle,
  };
}
