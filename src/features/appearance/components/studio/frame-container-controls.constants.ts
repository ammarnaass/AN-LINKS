import type {
  BioFrameBlur,
  BioFramePadding,
  BioFrameRadius,
  BioFrameShadow,
} from "@/shared/types/appearance-config.types";

export type FrameLocalizer = (ar: string, en: string, fr: string) => string;

export const FRAME_RADII: BioFrameRadius[] = ["none", "md", "xl", "2xl", "3xl"];
export const FRAME_BLURS: BioFrameBlur[] = ["none", "sm", "md", "lg", "xl"];
export const FRAME_PADDINGS: BioFramePadding[] = ["compact", "normal", "airy"];
export const FRAME_SHADOWS: BioFrameShadow[] = ["none", "soft", "strong", "glow"];

export function getFramePaddingLabel(padding: BioFramePadding, l: FrameLocalizer) {
  return padding === "compact"
    ? l("مضغوط", "Compact", "Compact")
    : padding === "airy"
      ? l("واسع", "Airy", "Aéré")
      : l("عادي", "Normal", "Normal");
}

export function getFrameShadowLabel(shadow: BioFrameShadow, l: FrameLocalizer) {
  return shadow === "none"
    ? l("بدون", "None", "Non")
    : shadow === "soft"
      ? l("ناعم", "Soft", "Doux")
      : shadow === "strong"
        ? l("قوي", "Strong", "Fort")
        : l("توهج", "Glow", "Halo");
}
