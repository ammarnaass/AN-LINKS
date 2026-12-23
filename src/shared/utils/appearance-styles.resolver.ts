import type React from "react";
import type {
  AppearanceConfig,
  BioBgPattern,
  BioButtonHover,
  BioFrameBlur,
  BioFramePadding,
  BioFrameRadius,
  BioFrameShadow,
  BioLineHeight,
} from "../types/appearance-config.types";
import { hexToRgba } from "./appearance-contrast.utils";
import { resolveSocialBarStyles, type ResolvedSocialBarStyles } from "./appearance-social-styles";

export { hexToRgba };

const FRAME_RADIUS_CLASS: Record<BioFrameRadius, string> = {
  none: "rounded-none",
  md: "rounded-md",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  "3xl": "rounded-3xl",
};

const FRAME_PADDING_CLASS: Record<BioFramePadding, string> = {
  compact: "p-3 sm:p-4",
  normal: "p-5 sm:p-7",
  airy: "p-7 sm:p-9",
};

const FRAME_BLUR_PX: Record<BioFrameBlur, string> = {
  none: "none",
  sm: "blur(6px)",
  md: "blur(14px)",
  lg: "blur(24px)",
  xl: "blur(36px)",
};

const FRAME_SHADOW_STYLE: Record<BioFrameShadow, string | undefined> = {
  none: "none",
  soft: "0 18px 45px rgba(0, 0, 0, 0.25)",
  strong: "0 26px 70px rgba(0, 0, 0, 0.45)",
  glow: undefined,
};

const BUTTON_HOVER_CLASS: Record<BioButtonHover, string> = {
  none: "",
  lift: "hover:-translate-y-0.5 transition-transform duration-200",
  glow: "hover:shadow-[0_0_20px_rgba(78,222,163,0.35)] transition-shadow duration-200",
  scale: "hover:scale-[1.02] transition-transform duration-200",
  pulse: "hover:animate-pulse",
};

export function getBgPatternStyle(pattern: BioBgPattern, accentColor?: string | null): React.CSSProperties | undefined {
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

const BIO_LINE_HEIGHT_CLASS: Record<BioLineHeight, string> = {
  tight: "leading-snug",
  normal: "leading-normal",
  relaxed: "leading-relaxed",
};

const AVATAR_SHADOW_CLASS: Record<"none" | "soft" | "strong", string> = {
  none: "shadow-none",
  soft: "shadow-lg",
  strong: "shadow-2xl",
};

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

export function computeAppearanceStyles(
  config: AppearanceConfig,
  accentColor?: string | null,
  overlayOpacity = 40,
  hasImageBg = false
): ComputedAppearanceStyles {
  const filters: string[] = [];
  if (config.bgBlur > 0) filters.push(`blur(${config.bgBlur}px)`);
  if (config.bgBrightness !== 100) filters.push(`brightness(${config.bgBrightness}%)`);

  const glowBase = config.ambientGlowColor || accentColor || "#4edea3";
  const frameStyle: React.CSSProperties = {
    maxWidth: `${config.frameMaxWidth}px`,
    backdropFilter: FRAME_BLUR_PX[config.frameBackdropBlur],
    WebkitBackdropFilter: FRAME_BLUR_PX[config.frameBackdropBlur],
    borderWidth: `${config.frameBorderWidth}px`,
    ...(config.frameBorderColor ? { borderColor: config.frameBorderColor } : {}),
    ...(config.frameBgColor
      ? { backgroundColor: hexToRgba(config.frameBgColor, config.frameBgOpacity) }
      : {}),
    ...(config.frameShadow === "glow"
      ? { boxShadow: `0 0 36px ${hexToRgba(glowBase, 30)}` }
      : FRAME_SHADOW_STYLE[config.frameShadow]
        ? { boxShadow: FRAME_SHADOW_STYLE[config.frameShadow] }
        : {}),
  };

  const buttonStyleOverride: React.CSSProperties | undefined =
    config.buttonBgColor ||
    config.buttonTextColor ||
    config.buttonBorderColor ||
    config.buttonBorderWidth > 0
      ? {
          ...(config.buttonBgColor ? { backgroundColor: config.buttonBgColor } : {}),
          ...(config.buttonTextColor ? { color: config.buttonTextColor } : {}),
          ...(config.buttonBorderColor ? { borderColor: config.buttonBorderColor } : {}),
          ...(config.buttonBorderWidth > 0
            ? { borderWidth: `${config.buttonBorderWidth}px`, borderStyle: "solid" }
            : {}),
        }
      : undefined;

  const buttonHeightClass =
    config.buttonHeight === "compact"
      ? "py-2.5"
      : config.buttonHeight === "tall"
        ? "py-4.5"
        : "py-3.5";

  const densityGapClass =
    config.contentDensity === "compact"
      ? "gap-2.5"
      : config.contentDensity === "airy"
        ? "gap-6"
        : "gap-4";

  return {
    bgFilterStyle: filters.length > 0 ? { filter: filters.join(" ") } : undefined,
    bgPatternStyle: getBgPatternStyle(config.bgPattern, accentColor),
    overlayStyle: hasImageBg
      ? { backgroundColor: hexToRgba(config.overlayColor, overlayOpacity) }
      : undefined,
    frameClassName: `${FRAME_RADIUS_CLASS[config.frameRadius]} ${FRAME_PADDING_CLASS[config.framePadding]}`,
    frameStyle,
    buttonHoverClass: BUTTON_HOVER_CLASS[config.buttonHoverEffect],
    buttonStyleOverride,
    buttonHeightClass,
    buttonAlignClass: config.buttonTextAlign === "start" ? "text-start justify-start" : "text-center justify-center",
    linksGapStyle: { gap: `${config.buttonGap}px` },
    densityGapClass,
    ambientGlowColor: config.ambientGlowEnabled ? glowBase : null,
    textPrimaryStyle: config.textPrimaryColor ? { color: config.textPrimaryColor } : undefined,
    textSecondaryStyle: config.textSecondaryColor ? { color: config.textSecondaryColor } : undefined,
    displayNameStyle: { fontSize: `${config.displayNameSize}px`, ...(config.textPrimaryColor ? { color: config.textPrimaryColor } : {}) },
    bioStyle: { fontSize: `${config.bioSize}px`, ...(config.textSecondaryColor ? { color: config.textSecondaryColor } : {}) },
    bioLineHeightClass: BIO_LINE_HEIGHT_CLASS[config.bioLineHeight],
    headerContainerAlignClass: config.headerAlign === "start" ? "items-start text-start" : "items-center text-center",
    headerTextAlignClass: config.headerAlign === "start" ? "text-start justify-start" : "text-center justify-center",
    avatarShadowClass: AVATAR_SHADOW_CLASS[config.avatarShadow],
    socialStyles: resolveSocialBarStyles(config, accentColor),
  };
}
