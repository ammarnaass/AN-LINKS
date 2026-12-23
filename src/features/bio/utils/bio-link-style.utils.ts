import type React from "react";
import { BORDER_RADIUS_MAP, BUTTON_SHADOWS, BUTTON_STYLES, THEMES } from "@/features/appearance";
import type { LinkItem } from "../types/bio.types";

export interface BioLinkCustomInlineStyle extends React.CSSProperties {
  borderColor?: string;
  backgroundColor?: string;
  color?: string;
  borderWidth?: string;
}

const CUSTOM_SHADOW_MAP: Record<string, string> = {
  glow: "shadow-[0_0_20px_rgba(78,222,163,0.35)]",
  strong: "shadow-xl",
  soft: "shadow-md",
  none: "shadow-none",
};

/** Resolves combined theme, button variant, shadow, radius, and custom inline styles for bio link cards. */
export function resolveBioLinkCardAppearance(params: {
  link: LinkItem;
  themeKey?: string;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  accentColor?: string | null;
  buttonShadow?: string | null;
  buttonClass?: string;
  baseStyleProps?: React.CSSProperties;
}) {
  const { link, themeKey, buttonStyle, borderRadius, accentColor, buttonShadow, buttonClass, baseStyleProps } = params;
  const effectiveButtonStyle = buttonStyle || "filled";
  const effectiveBorderRadius = borderRadius || "rounded-xl";
  const resolvedRadius = BORDER_RADIUS_MAP[effectiveBorderRadius] || effectiveBorderRadius;
  const theme = THEMES[themeKey || "layanDark"] || THEMES.layanDark;
  const styleModifier = BUTTON_STYLES[effectiveButtonStyle] || BUTTON_STYLES.filled;
  const shadowModifier = BUTTON_SHADOWS[buttonShadow || "none"] || BUTTON_SHADOWS.none;
  const resolvedButtonClass = (buttonClass || `${theme.buttonClass} ${styleModifier} ${shadowModifier}`).trim();
  const shadowClass = (link.customShadow && CUSTOM_SHADOW_MAP[link.customShadow]) || "";

  const customStyle: React.CSSProperties = {
    ...(accentColor && effectiveButtonStyle === "filled" ? { borderColor: accentColor } : {}),
    ...(baseStyleProps || {}),
    ...(link.customBgColor ? { backgroundColor: link.customBgColor } : {}),
    ...(link.customTextColor ? { color: link.customTextColor } : {}),
    ...(link.customBorderColor ? { borderColor: link.customBorderColor, borderWidth: "2px" } : {}),
  };

  return { resolvedRadius, resolvedButtonClass, shadowClass, customStyle };
}
