import {
  ALL_BIO_SECTIONS,
  type AppearanceConfig,
  type BioBgPattern,
  type BioBgSize,
  type BioButtonHeight,
  type BioButtonHover,
  type BioContentDensity,
  type BioCopilotPosition,
  type BioFrameBlur,
  type BioFramePadding,
  type BioFrameRadius,
  type BioFrameShadow,
  type BioHeaderAlign,
  type BioLineHeight,
  type BioModuleCardStyle,
  type BioSocialColorMode,
  type BioSocialIconShape,
  type BioSocialIconSize,
  type BioTextAlign,
} from "../types/appearance-config.types";

export const BG_PATTERNS = new Set<BioBgPattern>(["none", "dots", "grid", "noise", "aurora"]);
export const BG_SIZES = new Set<BioBgSize>(["cover", "contain"]);
export const FRAME_PADDINGS = new Set<BioFramePadding>(["compact", "normal", "airy"]);
export const FRAME_RADII = new Set<BioFrameRadius>(["none", "md", "xl", "2xl", "3xl"]);
export const FRAME_BLURS = new Set<BioFrameBlur>(["none", "sm", "md", "lg", "xl"]);
export const FRAME_SHADOWS = new Set<BioFrameShadow>(["none", "soft", "strong", "glow"]);
export const BUTTON_HEIGHTS = new Set<BioButtonHeight>(["compact", "normal", "tall"]);
export const BUTTON_HOVERS = new Set<BioButtonHover>(["none", "lift", "glow", "scale", "pulse"]);
export const TEXT_ALIGNS = new Set<BioTextAlign>(["center", "start"]);
export const LINE_HEIGHTS = new Set<BioLineHeight>(["tight", "normal", "relaxed"]);
export const DENSITIES = new Set<BioContentDensity>(["compact", "normal", "airy"]);
export const AVATAR_SHADOWS = new Set<"none" | "soft" | "strong">(["none", "soft", "strong"]);
export const HEADER_ALIGNS = new Set<BioHeaderAlign>(["center", "start"]);
export const SOCIAL_ICON_SHAPES = new Set<BioSocialIconShape>(["circle", "rounded", "square", "pill"]);
export const SOCIAL_ICON_SIZES = new Set<BioSocialIconSize>(["sm", "md", "lg"]);
export const SOCIAL_COLOR_MODES = new Set<BioSocialColorMode>(["theme", "brand", "accent", "monochrome"]);
export const MODULE_CARD_STYLES = new Set<BioModuleCardStyle>(["full", "compact"]);
export const COPILOT_POSITIONS = new Set<BioCopilotPosition>(["bottom-end", "bottom-start"]);

export const DEFAULT_APPEARANCE_CONFIG: AppearanceConfig = {
  coverBannerUrl: null,
  coverBannerHeight: 132,
  coverBannerOpacity: 100,
  avatarSize: 96,
  avatarGlow: false,
  avatarShadow: "soft",
  headerAlign: "center",
  showBio: true,
  showLocation: true,
  showShareQr: true,
  showLinksCount: true,

  bgBlur: 0,
  bgBrightness: 100,
  bgSize: "cover",
  bgPattern: "none",
  overlayColor: "#000000",
  ambientGlowEnabled: true,
  ambientGlowColor: null,

  frameMaxWidth: 460,
  framePadding: "normal",
  frameRadius: "2xl",
  frameBorderWidth: 1,
  frameBorderColor: null,
  frameBgColor: null,
  frameBgOpacity: 85,
  frameBackdropBlur: "md",
  frameShadow: "soft",

  buttonBgColor: null,
  buttonTextColor: null,
  buttonBorderColor: null,
  buttonBorderWidth: 0,
  buttonGap: 14,
  buttonHeight: "normal",
  buttonTextAlign: "center",
  buttonHoverEffect: "lift",

  textPrimaryColor: null,
  textSecondaryColor: null,
  displayNameSize: 22,
  bioSize: 14,
  bioLineHeight: "relaxed",
  contentDensity: "normal",

  sectionOrder: [...ALL_BIO_SECTIONS],
  showStore: true,
  showBooking: true,
  showNewsletter: true,
  showFooterReport: true,

  socialIconShape: "circle",
  socialIconSize: "md",
  socialIconColorMode: "theme",
  storeStyle: "full",
  bookingStyle: "full",
  newsletterStyle: "full",
  showFooterBranding: true,
  showAiCopilot: true,
  aiCopilotPosition: "bottom-end",
};
