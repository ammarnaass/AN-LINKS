import type React from "react";
import type {
  BioBgPattern,
  BioButtonHover,
  BioFrameBlur,
  BioFramePadding,
  BioFrameRadius,
  BioFrameShadow,
  BioLineHeight,
} from "../types/appearance-config.types";
import { hexToRgba } from "./appearance-contrast.utils";
import type { ResolvedSocialBarStyles } from "./appearance-social-styles";

export const FRAME_RADIUS_CLASS: Record<BioFrameRadius, string> = {
  none: "rounded-none",
  md: "rounded-md",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  "3xl": "rounded-3xl",
};

export const FRAME_PADDING_CLASS: Record<BioFramePadding, string> = {
  compact: "p-3 sm:p-4",
  normal: "p-5 sm:p-7",
  airy: "p-7 sm:p-9",
};

export const FRAME_BLUR_PX: Record<BioFrameBlur, string> = {
  none: "none",
  sm: "blur(6px)",
  md: "blur(14px)",
  lg: "blur(24px)",
  xl: "blur(36px)",
};

export const FRAME_SHADOW_STYLE: Record<BioFrameShadow, string | undefined> = {
  none: "none",
  soft: "0 18px 45px rgba(0, 0, 0, 0.25)",
  strong: "0 26px 70px rgba(0, 0, 0, 0.45)",
  glow: undefined,
};

export const BUTTON_HOVER_CLASS: Record<BioButtonHover, string> = {
  none: "",
  lift: "hover:-translate-y-0.5 transition-transform duration-200",
  glow: "hover:shadow-[0_0_20px_rgba(78,222,163,0.35)] transition-shadow duration-200",
  scale: "hover:scale-[1.02] transition-transform duration-200",
  pulse: "hover:animate-pulse",
};

export const BIO_LINE_HEIGHT_CLASS: Record<BioLineHeight, string> = {
  tight: "leading-snug",
  normal: "leading-normal",
  relaxed: "leading-relaxed",
};

export const AVATAR_SHADOW_CLASS: Record<"none" | "soft" | "strong", string> = {
  none: "shadow-none",
  soft: "shadow-lg",
  strong: "shadow-2xl",
};

export function getBgPatternStyle(
  pattern: BioBgPattern,
  accentColor?: string | null
): React.CSSProperties | undefined {
  const tint = accentColor || "#4edea3";
  if (pattern === "dots") {
    return {
      backgroundImage: `radial-gradient(${hexToRgba(tint, 22)} 1px, transparent 1px)`,
      backgroundSize: "18px 18px",
    };
  }
  if (pattern === "grid") {
    return {
      backgroundImage: `linear-gradient(${hexToRgba(tint, 12)} 1px, transparent 1px), linear-gradient(90deg, ${hexToRgba(tint, 12)} 1px, transparent 1px)`,
      backgroundSize: "28px 28px",
    };
  }
  if (pattern === "noise") {
    return {
      backgroundImage: `radial-gradient(${hexToRgba("#ffffff", 8)} 0.7px, transparent 0.7px), radial-gradient(${hexToRgba("#ffffff", 6)} 0.7px, transparent 0.7px)`,
      backgroundPosition: "0 0, 6px 6px",
      backgroundSize: "12px 12px",
    };
  }
  if (pattern === "aurora") {
    return {
      backgroundImage: `radial-gradient(ellipse at 20% 10%, ${hexToRgba(tint, 28)}, transparent 55%), radial-gradient(ellipse at 85% 80%, ${hexToRgba(tint, 18)}, transparent 50%)`,
    };
  }
  return undefined;
}

export interface ComputedAppearanceStyles {
  bgFilterStyle?: React.CSSProperties;
  bgPatternStyle?: React.CSSProperties;
  overlayStyle?: React.CSSProperties;
  frameClassName: string;
  frameStyle: React.CSSProperties;
  buttonHoverClass: string;
  buttonStyleOverride?: React.CSSProperties;
  buttonHeightClass: string;
  buttonAlignClass: string;
  linksGapStyle: React.CSSProperties;
  densityGapClass: string;
  ambientGlowColor: string | null;
  textPrimaryStyle?: React.CSSProperties;
  textSecondaryStyle?: React.CSSProperties;
  displayNameStyle: React.CSSProperties;
  bioStyle: React.CSSProperties;
  bioLineHeightClass: string;
  headerContainerAlignClass: string;
  headerTextAlignClass: string;
  avatarShadowClass: string;
  socialStyles: ResolvedSocialBarStyles;
}
