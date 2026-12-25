import type React from "react";
import type { AppearanceConfig } from "../types/appearance-config.types";
import { hexToRgba } from "./appearance-contrast.utils";
import { resolveSocialBarStyles } from "./appearance-social-styles";
import {
  AVATAR_SHADOW_CLASS,
  BIO_LINE_HEIGHT_CLASS,
  BUTTON_HOVER_CLASS,
  FRAME_BLUR_PX,
  FRAME_PADDING_CLASS,
  FRAME_RADIUS_CLASS,
  FRAME_SHADOW_STYLE,
  type ComputedAppearanceStyles,
  getBgPatternStyle,
} from "./appearance-styles.maps";

export type { ComputedAppearanceStyles };
export { hexToRgba, getBgPatternStyle };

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
