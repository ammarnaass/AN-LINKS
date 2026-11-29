export interface NetworkConfig {
  id: string;
  dbId?: string;
  name: string;
  placeholder: string;
  brandColor?: string;
}

export const DEFAULT_NETWORKS: NetworkConfig[] = [
  { id: "instagram", name: "إنستغرام", placeholder: "https://instagram.com/username", brandColor: "#E1306C" },
  { id: "x", name: "منصة إكس", placeholder: "https://x.com/username", brandColor: "#000000" },
  { id: "youtube", name: "يوتيوب", placeholder: "https://youtube.com/@channel", brandColor: "#FF0000" },
  { id: "tiktok", name: "تيك توك", placeholder: "https://tiktok.com/@username", brandColor: "#000000" },
  { id: "snapchat", name: "سناب شات", placeholder: "https://snapchat.com/add/username", brandColor: "#FFFC00" },
  { id: "whatsapp", name: "واتساب", placeholder: "https://wa.me/966500000000", brandColor: "#25D366" },
  { id: "telegram", name: "تيليجرام", placeholder: "https://t.me/username", brandColor: "#0088CC" },
  { id: "linkedin", name: "لينكد إن", placeholder: "https://linkedin.com/in/username", brandColor: "#0A66C2" },
  { id: "github", name: "جيت هاب", placeholder: "https://github.com/username", brandColor: "#24292E" },
  { id: "spotify", name: "سبوتيفاي", placeholder: "https://open.spotify.com/artist/...", brandColor: "#1DB954" },
  { id: "apple-music", name: "أبل ميوزك", placeholder: "https://music.apple.com/artist/...", brandColor: "#FA2D48" },
  { id: "soundcloud", name: "ساوند كلاود", placeholder: "https://soundcloud.com/artist", brandColor: "#FF5500" },
  { id: "anghami", name: "أنغامي", placeholder: "https://play.anghami.com/artist/...", brandColor: "#7928CA" },
  { id: "salla", name: "سلة", placeholder: "https://salla.sa/mystore", brandColor: "#00B4D8" },
  { id: "zid", name: "زد", placeholder: "https://zid.store/mystore", brandColor: "#6C5CE7" },
  { id: "discord", name: "ديسكورد", placeholder: "https://discord.gg/inviteCode", brandColor: "#5865F2" },
  { id: "twitch", name: "تويتش", placeholder: "https://twitch.tv/channel", brandColor: "#9146FF" },
  { id: "facebook", name: "فيسبوك", placeholder: "https://facebook.com/username", brandColor: "#1877F2" },
  { id: "pinterest", name: "بينترست", placeholder: "https://pinterest.com/username", brandColor: "#E60023" },
  { id: "custom", name: "رابط مخصص", placeholder: "https://example.com", brandColor: "#4EDEA3" },
];
