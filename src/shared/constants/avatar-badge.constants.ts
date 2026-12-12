import {
  AvatarBorderWidth,
  AvatarFrameShape,
  BadgeShape,
  BadgeSize,
} from "../types/theme-profile.types";

export interface AvatarFrameOption {
  value: AvatarFrameShape;
  labelAr: string;
  labelEn: string;
  clipPath?: string;
  borderRadius?: string;
}

export const AVATAR_FRAME_SHAPES: AvatarFrameOption[] = [
  { value: "circle", labelAr: "دائري ناعم", labelEn: "Circle", borderRadius: "rounded-full" },
  { value: "squircle", labelAr: "مربع انسيابي", labelEn: "Squircle", borderRadius: "rounded-2xl sm:rounded-3xl" },
  { value: "hexagon", labelAr: "سداسي عصري", labelEn: "Hexagon", clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)" },
  { value: "octagon", labelAr: "مثمن تقني", labelEn: "Octagon", clipPath: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)" },
  { value: "none", labelAr: "بدون إطار", labelEn: "None", borderRadius: "rounded-full" },
];

export const AVATAR_BORDER_WIDTHS: { value: AvatarBorderWidth; labelAr: string; labelEn: string; px: number }[] = [
  { value: "0", labelAr: "بدون (0px)", labelEn: "None (0px)", px: 0 },
  { value: "2", labelAr: "نحيف (2px)", labelEn: "Thin (2px)", px: 2 },
  { value: "4", labelAr: "متوسط (4px)", labelEn: "Medium (4px)", px: 4 },
  { value: "6", labelAr: "سميك (6px)", labelEn: "Thick (6px)", px: 6 },
  { value: "8", labelAr: "عريض بارز (8px)", labelEn: "Bold (8px)", px: 8 },
];

export const BADGE_SHAPES: { value: BadgeShape; labelAr: string; labelEn: string; clipPath?: string; borderRadius?: string }[] = [
  { value: "circle", labelAr: "دائري كلاسيك", labelEn: "Circle", borderRadius: "rounded-full" },
  { value: "shield", labelAr: "درع حماية", labelEn: "Shield", clipPath: "polygon(50% 0%, 100% 20%, 100% 70%, 50% 100%, 0% 70%, 0% 20%)" },
  { value: "star", labelAr: "نجمة شرفية", labelEn: "Star", clipPath: "polygon(50% 0%, 65% 28%, 95% 35%, 75% 60%, 79% 91%, 50% 77%, 21% 91%, 25% 60%, 5% 35%, 35% 28%)" },
  {
    value: "scallop",
    labelAr: "وردة مضلعة",
    labelEn: "Scallop",
    clipPath: "polygon(50% 0%, 63% 5%, 75% 15%, 85% 25%, 95% 37%, 100% 50%, 95% 63%, 85% 75%, 75% 85%, 63% 95%, 50% 100%, 37% 95%, 25% 85%, 15% 75%, 5% 63%, 0% 50%, 5% 37%, 15% 25%, 25% 15%, 37% 5%)",
  },
  { value: "hexagon", labelAr: "سداسي مميز", labelEn: "Hexagon", clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)" },
];

export const BADGE_SIZES: { value: BadgeSize; labelAr: string; labelEn: string; containerPx: number; iconPx: number }[] = [
  { value: "sm", labelAr: "صغير", labelEn: "SM", containerPx: 18, iconPx: 12 },
  { value: "md", labelAr: "متوسط (افتراضي)", labelEn: "MD", containerPx: 22, iconPx: 14 },
  { value: "lg", labelAr: "كبير", labelEn: "LG", containerPx: 26, iconPx: 16 },
  { value: "xl", labelAr: "ضخم بارز", labelEn: "XL", containerPx: 30, iconPx: 18 },
];

export interface BadgeIconItem {
  id: string;
  labelAr: string;
  labelEn: string;
  category: "verified" | "royalty" | "energy" | "special";
}

export const BADGE_AVAILABLE_ICONS: BadgeIconItem[] = [
  { id: "CheckCircle2", labelAr: "علامة صح رسمية", labelEn: "Verified Check", category: "verified" },
  { id: "BadgeCheck", labelAr: "شارة معتمدة", labelEn: "Certified Badge", category: "verified" },
  { id: "ShieldCheck", labelAr: "درع الأمان", labelEn: "Security Shield", category: "verified" },
  { id: "Crown", labelAr: "تاج ملكي", labelEn: "Royal Crown", category: "royalty" },
  { id: "Award", labelAr: "وسام شرفي", labelEn: "Honor Award", category: "royalty" },
  { id: "Trophy", labelAr: "كأس تفوق", labelEn: "Trophy", category: "royalty" },
  { id: "Star", labelAr: "نجمة ذهبية", labelEn: "Gold Star", category: "royalty" },
  { id: "Sparkles", labelAr: "بريق سحري", labelEn: "Sparkles", category: "energy" },
  { id: "Flame", labelAr: "شعلة حماس", labelEn: "Flame", category: "energy" },
  { id: "Zap", labelAr: "صاعقة طاقة", labelEn: "Lightning", category: "energy" },
  { id: "Rocket", labelAr: "صاروخ نمو", labelEn: "Rocket", category: "energy" },
  { id: "Diamond", labelAr: "ألماسة نادرة", labelEn: "Diamond", category: "special" },
  { id: "Heart", labelAr: "قلب نابض", labelEn: "Heart", category: "special" },
  { id: "Gem", labelAr: "جوهرة ثمينة", labelEn: "Gem", category: "special" },
  { id: "Check", labelAr: "صح بسيط", labelEn: "Simple Check", category: "verified" },
];

export const PRESET_BADGE_COLORS = [
  { color: "#10b981", label: "Emerald" },
  { color: "#3b82f6", label: "Royal Blue" },
  { color: "#f59e0b", label: "Amber Gold" },
  { color: "#8b5cf6", label: "Violet" },
  { color: "#ec4899", label: "Neon Pink" },
  { color: "#06b6d4", label: "Sky Cyan" },
  { color: "#ef4444", label: "Crimson" },
];
