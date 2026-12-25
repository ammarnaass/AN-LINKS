export interface LandingTemplateLink {
  title: string;
  subtitle?: string;
  icon: string;
  color?: string;
  badge?: string;
}

export interface LandingTemplate {
  id: string;
  category: "creator" | "store" | "podcast" | "writer";
  categoryName: string;
  creatorName: string;
  handle: string;
  role?: string;
  avatarUrl: string;
  bio: string;
  url: string;
  links: LandingTemplateLink[];
}

export interface LocalizedTemplateGallery {
  tag: string;
  title: string;
  subtitle: string;
  note: string;
  cta: string;
  templates: LandingTemplate[];
}
