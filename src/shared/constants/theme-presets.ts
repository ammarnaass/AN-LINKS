import { EXTRA_THEMES } from "./theme-presets-extra";

export interface ThemeConfig {
  id: string;
  name: string;
  nameAr: string;
  isDark: boolean;
  backgroundClass: string;
  cardClass: string;
  textPrimary: string;
  textSecondary: string;
  buttonClass: string;
  socialIconClass: string;
  accentColor: string;
  surfaceColor: string;
}

export const THEMES: Record<string, ThemeConfig> = {
  layanDark: {
    id: "layanDark", name: "Layan Dark Bento", nameAr: "ليان داكن (Layan Dark)", isDark: true,
    backgroundClass: "bg-[#0f131c]",
    cardClass: "bg-[#181c24]/90 border border-[#3c4a42]/40 backdrop-blur-xl shadow-2xl",
    textPrimary: "text-[#dfe2ee]", textSecondary: "text-[#bbcabf]",
    buttonClass: "bg-[#1c2028] hover:bg-[#262a33] text-[#dfe2ee] border border-[#3c4a42]/40 shadow-md",
    socialIconClass: "text-[#4edea3] hover:text-[#6ffbbe] bg-[#181c24] border border-[#3c4a42]/40",
    accentColor: "#4edea3", surfaceColor: "#181c24",
  },
  carbonDark: {
    id: "carbonDark", name: "Carbon Dark Pro", nameAr: "كربوني داكن (Carbon Dark)", isDark: true,
    backgroundClass: "bg-[#090d16]",
    cardClass: "bg-[#111827]/90 border border-[#3b82f6]/30 backdrop-blur-xl shadow-2xl",
    textPrimary: "text-[#f8fafc]", textSecondary: "text-[#94a3b8]",
    buttonClass: "bg-[#1e293b] hover:bg-[#334155] text-[#f8fafc] border border-[#3b82f6]/35 shadow-md",
    socialIconClass: "text-[#60a5fa] hover:text-white bg-[#1e293b] border border-[#3b82f6]/30",
    accentColor: "#3b82f6", surfaceColor: "#111827",
  },
  rawabetLight: {
    id: "rawabetLight", name: "Rawabet Luxury Light", nameAr: "روابط فاخر (Rawabet Light)", isDark: false,
    backgroundClass: "bg-[#faf7f2]",
    cardClass: "bg-white/95 border border-[#e5dfd3] shadow-xl backdrop-blur-md",
    textPrimary: "text-[#1c1917]", textSecondary: "text-[#78716c]",
    buttonClass: "bg-[#f5f0e6] hover:bg-[#ede5d6] text-[#1c1917] border border-[#e5dfd3] shadow-sm",
    socialIconClass: "text-[#b45309] hover:text-[#92400e] bg-white border border-[#e5dfd3]",
    accentColor: "#b45309", surfaceColor: "#ffffff",
  },
  minimalWarm: {
    id: "minimalWarm", name: "Minimal Warm", nameAr: "دافئ بسيط (Minimal Warm)", isDark: false,
    backgroundClass: "bg-gradient-to-b from-[#fdfaf4] to-[#f4ece0]",
    cardClass: "bg-[#ffffff]/95 border border-[#e7dccb] shadow-xl backdrop-blur-md",
    textPrimary: "text-[#1c1917]", textSecondary: "text-[#57534e]",
    buttonClass: "bg-[#f5efe6] hover:bg-[#ebe1d3] text-[#1c1917] border border-[#e7dccb] shadow-sm",
    socialIconClass: "text-[#d97706] hover:text-[#92400e] bg-white border border-[#e7dccb]",
    accentColor: "#f59e0b", surfaceColor: "#ffffff",
  },
  lavender: {
    id: "lavender", name: "Lavender Soft", nameAr: "لافندر ناعم (Lavender Soft)", isDark: false,
    backgroundClass: "bg-gradient-to-b from-[#faf5ff] via-[#f3e8ff] to-[#fce7f3]",
    cardClass: "bg-white/90 border border-[#e9d5ff] shadow-xl backdrop-blur-md",
    textPrimary: "text-[#3b0764]", textSecondary: "text-[#7e22ce]",
    buttonClass: "bg-[#fdf4ff] hover:bg-[#fae8ff] text-[#3b0764] border border-[#f5d0fe] shadow-sm",
    socialIconClass: "text-[#ec4899] hover:text-[#be185d] bg-white border border-[#fbcfe8]",
    accentColor: "#ec4899", surfaceColor: "#ffffff",
  },
  emerald: {
    id: "emerald", name: "Emerald Dark", nameAr: "نيون الزمرد (Emerald Dark)", isDark: true,
    backgroundClass: "bg-gradient-to-bl from-[#0a0e16] via-[#0f131c] to-[#003824]/30",
    cardClass: "bg-[#181c24]/80 border border-[#10b981]/30 backdrop-blur-md",
    textPrimary: "text-[#dfe2ee]", textSecondary: "text-[#4edea3]",
    buttonClass: "bg-[#1c2028] hover:bg-[#262a33] text-white border border-[#10b981]/40 shadow-sm",
    socialIconClass: "text-[#4edea3] hover:text-white bg-[#10b981]/20 border border-[#10b981]/30",
    accentColor: "#10b981", surfaceColor: "#181c24",
  },
  neonPurple: {
    id: "neonPurple", name: "Neon Violet", nameAr: "بنفسج نيون (Neon Violet)", isDark: true,
    backgroundClass: "bg-gradient-to-bl from-[#0f0c1b] via-[#16102b] to-[#251545]",
    cardClass: "bg-[#1f182c]/80 border border-[#a855f7]/30 backdrop-blur-md",
    textPrimary: "text-[#f3e8ff]", textSecondary: "text-[#c084fc]",
    buttonClass: "bg-[#281e3d] hover:bg-[#352752] text-[#f3e8ff] border border-[#a855f7]/40 shadow-sm",
    socialIconClass: "text-[#c084fc] hover:text-white bg-[#a855f7]/20 border border-[#a855f7]/30",
    accentColor: "#a855f7", surfaceColor: "#1f182c",
  },
  oceanBlue: {
    id: "oceanBlue", name: "Ocean Deep", nameAr: "أزرق محيطي (Ocean Deep)", isDark: true,
    backgroundClass: "bg-gradient-to-b from-[#0a0f1d] via-[#0f172a] to-[#0c1f38]",
    cardClass: "bg-[#0f172a]/90 border border-[#38bdf8]/30 backdrop-blur-md shadow-xl",
    textPrimary: "text-[#f0f9ff]", textSecondary: "text-[#7dd3fc]",
    buttonClass: "bg-[#1e293b] hover:bg-[#334155] text-[#f0f9ff] border border-[#38bdf8]/40 shadow-sm",
    socialIconClass: "text-[#38bdf8] hover:text-white bg-[#0284c7]/20 border border-[#38bdf8]/30",
    accentColor: "#38bdf8", surfaceColor: "#0f172a",
  },
  sunsetFire: {
    id: "sunsetFire", name: "Sunset Orange", nameAr: "غروب ناري (Sunset Orange)", isDark: true,
    backgroundClass: "bg-gradient-to-br from-[#1c0d0d] via-[#2a1515] to-[#451212]",
    cardClass: "bg-[#2a1515]/85 border border-[#f97316]/30 backdrop-blur-md shadow-xl",
    textPrimary: "text-[#fff7ed]", textSecondary: "text-[#fdba74]",
    buttonClass: "bg-[#381a1a] hover:bg-[#4a2424] text-[#fff7ed] border border-[#f97316]/40 shadow-sm",
    socialIconClass: "text-[#fb923c] hover:text-white bg-[#ea580c]/20 border border-[#f97316]/30",
    accentColor: "#f97316", surfaceColor: "#2a1515",
  },
  desertSand: {
    id: "desertSand", name: "Najd Desert", nameAr: "رمال نجد (Najd Desert)", isDark: false,
    backgroundClass: "bg-gradient-to-b from-[#fbf8f2] to-[#f4ebe1]",
    cardClass: "bg-[#fdfbf7]/90 border border-[#d6c7b2] shadow-lg backdrop-blur-md",
    textPrimary: "text-[#292524]", textSecondary: "text-[#78716c]",
    buttonClass: "bg-[#ebdcc9] hover:bg-[#dfcdb6] text-[#292524] border border-[#d6c7b2] shadow-sm",
    socialIconClass: "text-[#854d0e] hover:text-[#713f12] bg-[#fefce8] border border-[#d6c7b2]",
    accentColor: "#d97706", surfaceColor: "#fdfbf7",
  },
  ...EXTRA_THEMES,
};
