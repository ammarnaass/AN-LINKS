import type { ProfileData } from "@/features/bio";
import type {
  ButtonStyle,
  ButtonShadow,
  BorderRadius,
  FontFamily,
  BackgroundType,
  SocialPosition,
  CardStyle,
  AvatarFrameShape,
  AvatarBorderWidth,
  BadgeShape,
  BadgeSize,
} from "@/shared/types/theme-profile.types";

export type {
  ProfileData,
  ButtonStyle,
  ButtonShadow,
  BorderRadius,
  FontFamily,
  BackgroundType,
  SocialPosition,
  CardStyle,
  AvatarFrameShape,
  AvatarBorderWidth,
  BadgeShape,
  BadgeSize,
};

export interface AppearanceCustomizerProps {
  profile: ProfileData;
  onProfileChange: (newProfile: ProfileData) => void;
}

