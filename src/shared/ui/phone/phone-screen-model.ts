import type { BioSectionKey } from "@/shared/types/appearance-config.types";
import { resolveThemeStyles } from "../../utils/theme-resolver";
import { resolveAppearanceConfig } from "../../utils/appearance-config.schema";
import { computeAppearanceStyles } from "../../utils/appearance-styles.resolver";
import { getAvatarFrameStyles } from "../../utils/avatar-frame.utils";
import { BORDER_RADIUS_MAP } from "../../constants/theme-tokens";
import { isLinkWithinSchedule } from "../../utils/link-schedule";
import type { PhoneScreenContentProps } from "./phone-screen.types";

export function applyPhoneScreenDefaults(props: PhoneScreenContentProps): PhoneScreenContentProps {
  return {
    ...props,
    badgeEnabled: props.badgeEnabled === undefined ? true : props.badgeEnabled,
    links: props.links === undefined ? [] : props.links,
    socials: props.socials === undefined ? [] : props.socials,
    borderRadius: props.borderRadius === undefined ? "rounded-xl" : props.borderRadius,
    socialPosition: props.socialPosition === undefined ? "top" : props.socialPosition,
    servicesCount: props.servicesCount === undefined ? 0 : props.servicesCount,
    productsCount: props.productsCount === undefined ? 0 : props.productsCount,
    previewProducts: props.previewProducts === undefined ? [] : props.previewProducts,
    newsletterEnabled: props.newsletterEnabled === undefined ? true : props.newsletterEnabled,
    allowRemoveBranding: props.allowRemoveBranding === undefined ? false : props.allowRemoveBranding,
    allowAiCopilot: props.allowAiCopilot === undefined ? false : props.allowAiCopilot,
  };
}

export function resolveActiveLinks(links: PhoneScreenContentProps["links"]) {
  return (links || [])
    .filter((l) => l.isActive !== false && !l.isArchived && isLinkWithinSchedule(l))
    .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
}

export function resolveInitialLetter(
  displayName: string | undefined,
  username: string | undefined,
  locale: string
) {
  const fallbackChar = locale === "ar" ? "ر" : "A";
  return (displayName?.trim()?.charAt(0) || username?.trim()?.charAt(0) || fallbackChar).toUpperCase();
}

function hasExplicitSectionOrder(appearanceConfig: PhoneScreenContentProps["appearanceConfig"]) {
  return Boolean(
    appearanceConfig &&
      typeof appearanceConfig === "object" &&
      Array.isArray((appearanceConfig as { sectionOrder?: unknown }).sectionOrder)
  );
}

export function resolveEffectiveSections(
  cfg: { sectionOrder: BioSectionKey[] },
  appearanceConfig: PhoneScreenContentProps["appearanceConfig"],
  socialPosition: string | null | undefined
): BioSectionKey[] {
  if (hasExplicitSectionOrder(appearanceConfig)) return cfg.sectionOrder;
  const withoutSocials = cfg.sectionOrder.filter((s) => s !== "socials");
  return socialPosition === "bottom" ? [...withoutSocials, "socials"] : ["socials", ...withoutSocials];
}

export function resolveShowBranding(
  cfg: { showFooterBranding: boolean },
  appearanceConfig: PhoneScreenContentProps["appearanceConfig"],
  allowRemoveBranding: boolean | undefined
) {
  const hasExplicitBranding = Boolean(
    appearanceConfig &&
      typeof appearanceConfig === "object" &&
      typeof (appearanceConfig as { showFooterBranding?: unknown }).showFooterBranding === "boolean"
  );
  return !allowRemoveBranding || (hasExplicitBranding ? cfg.showFooterBranding : false);
}

export function resolvePhoneScreenModel(props: PhoneScreenContentProps, locale: string) {
  const {
    themeKey,
    accentColor,
    buttonStyle,
    borderRadius,
    font,
    backgroundType,
    customBackground,
    buttonShadow,
    bgOverlayOpacity,
    cardStyle,
  } = props;

  const styles = resolveThemeStyles({
    themeKey,
    accentColor,
    buttonStyle,
    borderRadius,
    font,
    backgroundType,
    customBackground,
    buttonShadow,
    bgOverlayOpacity,
    cardStyle,
  });
  const cfg = resolveAppearanceConfig(props.appearanceConfig);
  const computed = computeAppearanceStyles(
    cfg,
    accentColor,
    bgOverlayOpacity ?? 40,
    backgroundType === "IMAGE" && Boolean(customBackground)
  );
  const frameStyles = getAvatarFrameStyles(
    props.avatarFrameShape || "circle",
    props.avatarBorderWidth || "2",
    props.avatarBorderColor,
    accentColor || "#4edea3"
  );
  const activeLinks = resolveActiveLinks(props.links);
  const initialLetter = resolveInitialLetter(props.displayName, props.username, locale);
  const resolvedRadius = BORDER_RADIUS_MAP[borderRadius || "rounded-xl"] || borderRadius || "rounded-xl";
  const effectiveSections = resolveEffectiveSections(cfg, props.appearanceConfig, props.socialPosition);
  const showBranding = resolveShowBranding(cfg, props.appearanceConfig, props.allowRemoveBranding);
  const showCopilot = Boolean(props.allowAiCopilot && cfg.showAiCopilot);

  return {
    styles,
    cfg,
    computed,
    frameStyles,
    activeLinks,
    initialLetter,
    resolvedRadius,
    effectiveSections,
    showBranding,
    showCopilot,
  };
}

export type PhoneScreenModel = ReturnType<typeof resolvePhoneScreenModel>;
