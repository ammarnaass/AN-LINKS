export type BioSectionKey = "links" | "store" | "booking" | "newsletter" | "socials";
export type BioHeaderAlign = "center" | "start";
export type BioTextAlign = "center" | "start";
export type BioBgPattern = "none" | "dots" | "grid" | "noise" | "aurora";
export type BioBgSize = "cover" | "contain";
export type BioFramePadding = "compact" | "normal" | "airy";
export type BioFrameRadius = "none" | "md" | "xl" | "2xl" | "3xl";
export type BioFrameBlur = "none" | "sm" | "md" | "lg" | "xl";
export type BioFrameShadow = "none" | "soft" | "strong" | "glow";
export type BioButtonHover = "none" | "lift" | "glow" | "scale" | "pulse";
export type BioButtonHeight = "compact" | "normal" | "tall";
export type BioContentDensity = "compact" | "normal" | "airy";
export type BioLineHeight = "tight" | "normal" | "relaxed";
export type BioSocialIconShape = "circle" | "rounded" | "square" | "pill";
export type BioSocialIconSize = "sm" | "md" | "lg";
export type BioSocialColorMode = "theme" | "brand" | "accent" | "monochrome";
export type BioModuleCardStyle = "full" | "compact";
export type BioCopilotPosition = "bottom-end" | "bottom-start";

export interface AppearanceConfig {
  // 1. Header & Identity
  coverBannerUrl: string | null;
  coverBannerHeight: number; // 80 - 240 px
  coverBannerOpacity: number; // 10 - 100 %
  avatarSize: number; // 64 - 140 px
  avatarGlow: boolean;
  avatarShadow: "none" | "soft" | "strong";
  headerAlign: BioHeaderAlign;
  showBio: boolean;
  showLocation: boolean;
  showShareQr: boolean;
  showLinksCount: boolean;

  // 2. Background & Atmosphere
  bgBlur: number; // 0 - 24 px
  bgBrightness: number; // 50 - 130 %
  bgSize: BioBgSize;
  bgPattern: BioBgPattern;
  overlayColor: string; // #hex
  ambientGlowEnabled: boolean;
  ambientGlowColor: string | null; // #hex

  // 3. Main Frame & Container
  frameMaxWidth: number; // 380 - 720 px
  framePadding: BioFramePadding;
  frameRadius: BioFrameRadius;
  frameBorderWidth: number; // 0 - 4 px
  frameBorderColor: string | null; // #hex
  frameBgColor: string | null; // #hex
  frameBgOpacity: number; // 0 - 100 %
  frameBackdropBlur: BioFrameBlur;
  frameShadow: BioFrameShadow;

  // 4. Links & Buttons
  buttonBgColor: string | null; // #hex
  buttonTextColor: string | null; // #hex
  buttonBorderColor: string | null; // #hex
  buttonBorderWidth: number; // 0 - 4 px
  buttonGap: number; // 6 - 28 px
  buttonHeight: BioButtonHeight;
  buttonTextAlign: BioTextAlign;
  buttonHoverEffect: BioButtonHover;

  // 5. Typography & Rhythm
  textPrimaryColor: string | null; // #hex
  textSecondaryColor: string | null; // #hex
  displayNameSize: number; // 16 - 36 px
  bioSize: number; // 12 - 20 px
  bioLineHeight: BioLineHeight;
  contentDensity: BioContentDensity;

  // 6. Sections Order & Visibility
  sectionOrder: BioSectionKey[];
  showStore: boolean;
  showBooking: boolean;
  showNewsletter: boolean;
  showFooterReport: boolean;

  // 7. Socials, Module Styles, Branding & AI Copilot
  socialIconShape: BioSocialIconShape;
  socialIconSize: BioSocialIconSize;
  socialIconColorMode: BioSocialColorMode;
  storeStyle: BioModuleCardStyle;
  bookingStyle: BioModuleCardStyle;
  newsletterStyle: BioModuleCardStyle;
  showFooterBranding: boolean;
  showAiCopilot: boolean;
  aiCopilotPosition: BioCopilotPosition;
}

export type PartialAppearanceConfig = Partial<AppearanceConfig>;

export const ALL_BIO_SECTIONS: BioSectionKey[] = [
  "links",
  "store",
  "booking",
  "newsletter",
  "socials",
];
